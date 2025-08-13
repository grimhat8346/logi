const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const morgan = require('morgan')
const jwt = require('jsonwebtoken')
const { v4: uuidv4 } = require('uuid')
const bcrypt = require('bcryptjs')

const app = express()
const PORT = process.env.PORT || 3000

// Middleware
app.use(helmet())
app.use(cors())
app.use(morgan('combined'))
app.use(express.json())

// JWT Secret (in production, use environment variable)
const JWT_SECRET = 'wallet-api-secret-key-change-in-production'

// Mock data storage
const users = new Map()
const wallets = new Map()
const transactions = new Map()
const pendingTransactions = new Map()

// Initialize with some test data
const initializeMockData = () => {
	// Create test user
	const testUserId = uuidv4()
	const testWalletId = uuidv4()

	users.set(testUserId, {
		userId: testUserId,
		walletId: testWalletId,
		name: 'John Doe',
		locale: 'en-US',
		region: 'AT',
		timezone: 'Europe/Vienna',
		email: 'john.doe@example.com',
		password: bcrypt.hashSync('testpass123', 10),
	})

	// Create empty wallet
	wallets.set(testWalletId, {
		walletId: testWalletId,
		currencyClips: [],
		createdAt: new Date().toISOString(),
		updatedAt: new Date().toISOString(),
	})

	console.log('Mock data initialized')
	console.log('Test user ID:', testUserId)
	console.log('Test wallet ID:', testWalletId)
	console.log('Test credentials: username=testuser, password=testpass123')
}

// Authentication middleware
const authenticateToken = (req, res, next) => {
	const authHeader = req.headers['authorization']
	const token = authHeader && authHeader.split(' ')[1]

	if (!token) {
		return res.status(401).json({ error: 'Access token required' })
	}

	jwt.verify(token, JWT_SECRET, (err, user) => {
		if (err) {
			return res.status(403).json({ error: 'Invalid or expired token' })
		}
		req.user = user
		next()
	})
}

// Service ID validation middleware
const validateServiceId = (req, res, next) => {
	const serviceId = req.headers['x-service-id']

	if (!serviceId) {
		return res.status(400).json({ error: 'X-Service-Id header is required' })
	}

	// For mock purposes, accept any service ID
	req.serviceId = serviceId
	next()
}

// Helper function to simulate external service delay
const simulateExternalService = async (
	transactionId,
	amount,
	type,
	currency,
	walletId
) => {
	return new Promise(resolve => {
		const delay = Math.random() * 2000 // 0-2 seconds

		setTimeout(() => {
			// Simulate approval/denial logic
			let outcome = 'approved'

			// Deny if debit and insufficient funds
			if (type === 'debit') {
				const wallet = wallets.get(walletId)
				const currencyClip = wallet.currencyClips.find(
					clip => clip.currency === currency
				)

				if (!currencyClip || currencyClip.balance < amount) {
					outcome = 'denied'
				}
			}

			resolve({ outcome, delay })
		}, delay)
	})
}

// Routes

// POST /user/login
app.post('/user/login', validateServiceId, (req, res) => {
	const { username, password } = req.body

	if (!username || !password) {
		return res.status(400).json({ error: 'Username and password are required' })
	}

	// Find user (in real app, this would query a database)
	let user = null
	for (const [userId, userData] of users) {
		if (userData.email === username || userId === username) {
			user = userData
			break
		}
	}

	if (!user || !bcrypt.compareSync(password, user.password)) {
		return res.status(401).json({ error: 'Invalid credentials' })
	}

	// Generate JWT token
	const token = jwt.sign(
		{
			userId: user.userId,
			walletId: user.walletId,
			email: user.email,
		},
		JWT_SECRET,
		{ expiresIn: '1h' }
	)

	// Generate refresh token
	const refreshToken = jwt.sign(
		{
			userId: user.userId,
			scope: 'refresh',
		},
		JWT_SECRET,
		{ expiresIn: '7d' }
	)

	const expiry = new Date()
	expiry.setHours(expiry.getHours() + 1)

	res.json({
		token,
		refreshToken,
		expiry: expiry.toISOString(),
		userId: user.userId,
	})
})

// GET /user/info/{userId}
app.get('/user/info/:userId', authenticateToken, (req, res) => {
	const { userId } = req.params

	// Check if user is requesting their own info
	if (req.user.userId !== userId) {
		return res.status(403).json({ error: 'Access denied' })
	}

	const user = users.get(userId)
	if (!user) {
		return res.status(404).json({ error: 'User not found' })
	}

	res.json({
		walletId: user.walletId,
		name: user.name,
		locale: user.locale,
		region: user.region,
		timezone: user.timezone,
		email: user.email,
	})
})

// GET /wallet/{walletId}
app.get('/wallet/:walletId', authenticateToken, (req, res) => {
	const { walletId } = req.params

	// Check if user owns this wallet
	if (req.user.walletId !== walletId) {
		return res.status(403).json({ error: 'Access denied' })
	}

	const wallet = wallets.get(walletId)
	if (!wallet) {
		return res.status(404).json({ error: 'Wallet not found' })
	}

	res.json(wallet)
})

// POST /wallet/{walletId}/transaction
app.post(
	'/wallet/:walletId/transaction',
	authenticateToken,
	async (req, res) => {
		const { walletId } = req.params
		const { currency, amount, type } = req.body

		// Check if user owns this wallet
		if (req.user.walletId !== walletId) {
			return res.status(403).json({ error: 'Access denied' })
		}

		// Validate request
		if (!currency || !amount || !type) {
			return res
				.status(400)
				.json({ error: 'Currency, amount, and type are required' })
		}

		// Validate currency format (3-letter ISO code)
		if (!/^[A-Z]{3}$/.test(currency)) {
			return res
				.status(400)
				.json({ error: 'Currency must be a valid 3-letter ISO code' })
		}

		if (!['credit', 'debit'].includes(type)) {
			return res.status(400).json({ error: 'Type must be credit or debit' })
		}

		if (amount <= 0) {
			return res.status(400).json({ error: 'Amount must be positive' })
		}

		const wallet = wallets.get(walletId)
		if (!wallet) {
			return res.status(404).json({ error: 'Wallet not found' })
		}

		const transactionId = uuidv4()
		const createdAt = new Date().toISOString()

		// Check if this is a debit and if there are sufficient funds
		if (type === 'debit') {
			const currencyClip = wallet.currencyClips.find(
				clip => clip.currency === currency
			)
			if (!currencyClip || currencyClip.balance < amount) {
				return res.status(400).json({ error: 'Insufficient funds' })
			}
		}

		// Simulate external service call
		const { outcome, delay } = await simulateExternalService(
			transactionId,
			amount,
			type,
			currency,
			walletId
		)

		if (delay < 1000) {
			// Immediate response
			const updatedAt = new Date().toISOString()

			// Update wallet
			updateWalletBalance(wallet, currency, amount, type)

			// Store transaction
			const transaction = {
				transactionId,
				currency,
				amount,
				type,
				status: 'finished',
				outcome,
				createdAt,
				updatedAt,
			}
			transactions.set(transactionId, transaction)

			res.json({
				transactionId,
				status: 'finished',
				outcome,
				createdAt,
				updatedAt,
			})
		} else {
			// Pending response
			const transaction = {
				transactionId,
				currency,
				amount,
				type,
				status: 'pending',
				createdAt,
			}

			transactions.set(transactionId, transaction)
			pendingTransactions.set(transactionId, {
				wallet,
				currency,
				amount,
				type,
				createdAt,
			})

			// Schedule completion after delay
			setTimeout(() => {
				completePendingTransaction(transactionId, outcome)
			}, delay)

			res.json({
				transactionId,
				status: 'pending',
				createdAt,
			})
		}
	}
)

// GET /wallet/{walletId}/transaction/{transactionId}
app.get(
	'/wallet/:walletId/transaction/:transactionId',
	authenticateToken,
	(req, res) => {
		const { walletId, transactionId } = req.params

		// Check if user owns this wallet
		if (req.user.walletId !== walletId) {
			return res.status(403).json({ error: 'Access denied' })
		}

		const transaction = transactions.get(transactionId)
		if (!transaction) {
			return res.status(404).json({ error: 'Transaction not found' })
		}

		res.json(transaction)
	}
)

// GET /wallet/{walletId}/transactions
app.get('/wallet/:walletId/transactions', authenticateToken, (req, res) => {
	const { walletId } = req.params
	const { page = 1, startDate, endDate } = req.query

	// Check if user owns this wallet
	if (req.user.walletId !== walletId) {
		return res.status(403).json({ error: 'Access denied' })
	}

	// Filter transactions for this wallet
	let filteredTransactions = []
	for (const [id, transaction] of transactions) {
		// Check if transaction belongs to this wallet (you might want to add walletId to transaction)
		if (transaction.walletId === walletId || !transaction.walletId) {
			let include = true

			// Apply date filters
			if (startDate) {
				const start = new Date(startDate)
				const created = new Date(transaction.createdAt)
				if (created < start) include = false
			}

			if (endDate && include) {
				const end = new Date(endDate)
				const created = new Date(transaction.createdAt)
				if (created > end) include = false
			}

			if (include) {
				filteredTransactions.push(transaction)
			}
		}
	}

	// Sort by creation date (newest first)
	filteredTransactions.sort(
		(a, b) => new Date(b.createdAt) - new Date(a.createdAt)
	)

	// Pagination
	const pageSize = 10
	const totalCount = filteredTransactions.length
	const totalPages = Math.ceil(totalCount / pageSize)
	const currentPage = parseInt(page)
	const startIndex = (currentPage - 1) * pageSize
	const endIndex = startIndex + pageSize
	const paginatedTransactions = filteredTransactions.slice(startIndex, endIndex)

	res.json({
		transactions: paginatedTransactions,
		totalCount,
		currentPage,
		totalPages,
	})
})

// Helper function to update wallet balance
function updateWalletBalance(wallet, currency, amount, type) {
	let currencyClip = wallet.currencyClips.find(
		clip => clip.currency === currency
	)

	if (!currencyClip) {
		currencyClip = {
			currency,
			balance: 0,
			lastTransaction: new Date().toISOString(),
			transactionCount: 0,
		}
		wallet.currencyClips.push(currencyClip)
	}

	if (type === 'credit') {
		currencyClip.balance += amount
	} else {
		currencyClip.balance -= amount
	}

	currencyClip.lastTransaction = new Date().toISOString()
	currencyClip.transactionCount += 1
	wallet.updatedAt = new Date().toISOString()
}

// Helper function to complete pending transactions
function completePendingTransaction(transactionId, outcome) {
	const pending = pendingTransactions.get(transactionId)
	if (!pending) return

	const { wallet, currency, amount, type } = pending
	const updatedAt = new Date().toISOString()

	// Update wallet if approved
	if (outcome === 'approved') {
		updateWalletBalance(wallet, currency, amount, type)
	}

	// Update transaction
	const transaction = transactions.get(transactionId)
	if (transaction) {
		transaction.status = 'finished'
		transaction.outcome = outcome
		transaction.updatedAt = updatedAt
	}

	// Clean up pending transaction
	pendingTransactions.delete(transactionId)
}

// Health check endpoint
app.get('/health', (req, res) => {
	res.json({
		status: 'healthy',
		timestamp: new Date().toISOString(),
		uptime: process.uptime(),
	})
})

// Error handling middleware
app.use((err, req, res, next) => {
	console.error(err.stack)
	res.status(500).json({ error: 'Something went wrong!' })
})

// 404 handler
app.use((req, res) => {
	res.status(404).json({ error: 'Endpoint not found' })
})

// Start server
app.listen(PORT, () => {
	console.log(`🚀 Wallet API Mock Server running on port ${PORT}`)
	console.log(`📖 API Documentation: http://localhost:${PORT}`)
	console.log(`🔍 Health Check: http://localhost:${PORT}/health`)

	initializeMockData()
})

module.exports = app

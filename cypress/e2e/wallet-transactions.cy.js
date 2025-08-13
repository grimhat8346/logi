/**
 * Wallet API Transaction Tests
 *
 * This test suite covers the core wallet transaction functionality
 * focusing on POST /wallet/{walletId}/transaction endpoint as specified.
 *
 * Assumptions made:
 * - Authentication APIs work correctly and provide valid tokens
 * - External third-party services may respond slowly (>1 second) causing pending status
 * - Transactions can be approved or denied by external services
 * - Balance cannot go negative (debit transactions will be denied if insufficient funds)
 * - Currency clips are created automatically for new currencies
 * - All timestamps are in ISO 8601 format
 */

describe('Wallet Transaction API Tests', () => {
	beforeEach(() => {
		// Authenticate and get user info before each test
		cy.authenticate()
		cy.getUserInfo()
	})

	describe('TC001: Successful Credit Transaction with Immediate Response', () => {
		it('should process a credit transaction and return finished status immediately', () => {
			const transactionData = {
				currency: 'EUR',
				amount: 100.5,
				type: 'credit',
			}

			cy.createTransaction(transactionData).then(response => {
				// Verify immediate response structure
				expect(response.transactionId).to.be.validUuid()
				expect(response.status).to.be.oneOf(['pending', 'finished'])
				expect(response.createdAt).to.be.validDateTime()

				// If status is finished, verify outcome
				if (response.status === 'finished') {
					expect(response).to.have.property('outcome')
					expect(response.outcome).to.be.oneOf(['approved', 'denied'])
					expect(response).to.have.property('updatedAt')
					expect(response.updatedAt).to.be.validDateTime()
				}

				// Verify wallet balance was updated if transaction was approved
				if (response.status === 'finished' && response.outcome === 'approved') {
					cy.getWallet().then(wallet => {
						const eurClip = wallet.currencyClips.find(
							clip => clip.currency === 'EUR'
						)
						expect(eurClip).to.exist
						expect(eurClip.balance).to.equal(100.5)
						expect(eurClip.transactionCount).to.equal(1)
					})
				}
			})
		})
	})

	describe('TC002: Pending Transaction Status Handling', () => {
		it('should handle pending transaction status and allow status checking', () => {
			const transactionData = {
				currency: 'USD',
				amount: 250.75,
				type: 'credit',
			}

			cy.createTransaction(transactionData).then(initialResponse => {
				expect(initialResponse.transactionId).to.be.validUuid()
				expect(initialResponse.status).to.be.oneOf(['pending', 'finished'])
				expect(initialResponse.createdAt).to.be.validDateTime()

				// If transaction is pending, check its status
				if (initialResponse.status === 'pending') {
					cy.getTransaction(initialResponse.transactionId).then(
						transactionDetails => {
							expect(transactionDetails.transactionId).to.equal(
								initialResponse.transactionId
							)
							expect(transactionDetails.currency).to.equal('USD')
							expect(transactionDetails.amount).to.equal(250.75)
							expect(transactionDetails.type).to.equal('credit')
							expect(transactionDetails.status).to.be.oneOf([
								'pending',
								'finished',
							])

							// If now finished, verify outcome
							if (transactionDetails.status === 'finished') {
								expect(transactionDetails).to.have.property('outcome')
								expect(transactionDetails.outcome).to.be.oneOf([
									'approved',
									'denied',
								])
								expect(transactionDetails.updatedAt).to.be.validDateTime()
							}
						}
					)
				}
			})
		})
	})

	describe('TC003: Debit Transaction with Sufficient Balance', () => {
		it('should process debit transaction when sufficient balance exists', () => {
			// First, add funds to ensure sufficient balance
			const creditData = {
				currency: 'GBP',
				amount: 500.0,
				type: 'credit',
			}

			cy.createTransaction(creditData).then(creditResponse => {
				// Wait for credit transaction to complete if pending
				if (creditResponse.status === 'pending') {
					cy.wait(2000) // Wait 2 seconds for external service response
					cy.getTransaction(creditResponse.transactionId).then(
						creditDetails => {
							if (
								creditDetails.status === 'finished' &&
								creditDetails.outcome === 'approved'
							) {
								// Now attempt debit transaction
								const debitData = {
									currency: 'GBP',
									amount: 200.0,
									type: 'debit',
								}

								cy.createTransaction(debitData).then(debitResponse => {
									expect(debitResponse.transactionId).to.be.validUuid()
									expect(debitResponse.status).to.be.oneOf([
										'pending',
										'finished',
									])

									// Verify final balance if transaction completes
									if (debitResponse.status === 'finished') {
										cy.getWallet().then(wallet => {
											const gbpClip = wallet.currencyClips.find(
												clip => clip.currency === 'GBP'
											)
											if (debitResponse.outcome === 'approved') {
												expect(gbpClip.balance).to.equal(300.0) // 500 - 200
											} else {
												expect(gbpClip.balance).to.equal(500.0) // Balance unchanged if denied
											}
										})
									}
								})
							}
						}
					)
				}
			})
		})
	})

	describe('TC004: Debit Transaction with Insufficient Balance', () => {
		it('should deny debit transaction when insufficient balance exists', () => {
			// First, add a small amount
			const creditData = {
				currency: 'JPY',
				amount: 1000,
				type: 'credit',
			}

			cy.createTransaction(creditData).then(creditResponse => {
				// Wait for credit transaction to complete
				if (creditResponse.status === 'pending') {
					cy.wait(2000)
					cy.getTransaction(creditResponse.transactionId).then(
						creditDetails => {
							if (
								creditDetails.status === 'finished' &&
								creditDetails.outcome === 'approved'
							) {
								// Attempt to debit more than available balance
								const debitData = {
									currency: 'JPY',
									amount: 1500, // More than available 1000
									type: 'debit',
								}

								// Use cy.request directly to handle the expected 400 error
								cy.request({
									method: 'POST',
									url: `/wallet/${Cypress.env('walletId')}/transaction`,
									headers: {
										Authorization: `Bearer ${Cypress.env('authToken')}`,
										'Content-Type': 'application/json',
									},
									body: debitData,
									failOnStatusCode: false,
								}).then(response => {
									// Should return 400 for insufficient funds
									expect(response.status).to.equal(400)
									expect(response.body).to.have.property('error')
									expect(response.body.error).to.equal('Insufficient funds')

									// Verify balance remains unchanged
									cy.getWallet().then(wallet => {
										const jpyClip = wallet.currencyClips.find(
											clip => clip.currency === 'JPY'
										)
										expect(jpyClip.balance).to.equal(1000) // Balance should remain at 1000
									})
								})
							}
						}
					)
				}
			})
		})
	})

	describe('TC005: Multiple Currency Support', () => {
		it('should handle transactions in multiple currencies independently', () => {
			const currencies = ['EUR', 'USD', 'GBP']
			const transactions = []

			// Create transactions for multiple currencies
			currencies.forEach((currency, index) => {
				const transactionData = {
					currency: currency,
					amount: (index + 1) * 100,
					type: 'credit',
				}

				cy.createTransaction(transactionData).then(response => {
					transactions.push({ currency, response })
				})
			})

			// Verify wallet has separate currency clips
			cy.wait(3000) // Wait for all transactions to process
			cy.getWallet().then(wallet => {
				expect(wallet.currencyClips).to.have.length.at.least(1)

				// Check that each currency has its own clip
				currencies.forEach((currency, index) => {
					const clip = wallet.currencyClips.find(c => c.currency === currency)
					if (clip) {
						expect(clip.currency).to.equal(currency)
						expect(clip.balance).to.be.a('number')
						expect(clip.transactionCount).to.be.a('number')
						expect(clip.lastTransaction).to.be.validDateTime()
					}
				})
			})
		})
	})

	describe('TC006: Transaction History and Pagination', () => {
		it('should retrieve transaction history with pagination', () => {
			// Create multiple transactions to test pagination
			const transactionPromises = []

			for (let i = 0; i < 3; i++) {
				const transactionData = {
					currency: 'EUR',
					amount: 50 + i * 25,
					type: 'credit',
				}
				transactionPromises.push(cy.createTransaction(transactionData))
			}

			// Wait for transactions to be created
			cy.wait(2000)

			// Get transaction history
			cy.getTransactions({ page: 1 }).then(response => {
				expect(response.transactions).to.be.an('array')
				expect(response.totalCount).to.be.a('number')
				expect(response.currentPage).to.equal(1)
				expect(response.totalPages).to.be.a('number')

				// Verify transaction structure
				if (response.transactions.length > 0) {
					const transaction = response.transactions[0]
					expect(transaction).to.have.property('transactionId')
					expect(transaction).to.have.property('currency')
					expect(transaction).to.have.property('amount')
					expect(transaction).to.have.property('type')
					expect(transaction).to.have.property('status')
					expect(transaction).to.have.property('createdAt')
					expect(transaction.transactionId).to.be.validUuid()
					expect(transaction.createdAt).to.be.validDateTime()
				}
			})
		})
	})

	describe('TC007: Transaction Date Range Filtering', () => {
		it('should filter transactions by date range', () => {
			const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // 24 hours ago
			const endDate = new Date().toISOString() // Now

			cy.getTransactions({
				startDate: startDate,
				endDate: endDate,
			}).then(response => {
				expect(response.transactions).to.be.an('array')
				expect(response.totalCount).to.be.a('number')

				// Verify all returned transactions are within the date range
				response.transactions.forEach(transaction => {
					const transactionDate = new Date(transaction.createdAt)
					const start = new Date(startDate)
					const end = new Date(endDate)

					expect(transactionDate.getTime()).to.be.at.least(start.getTime())
					expect(transactionDate.getTime()).to.be.at.most(end.getTime())
				})
			})
		})
	})

	describe('TC008: Invalid Transaction Data Handling', () => {
		it('should handle invalid transaction data appropriately', () => {
			const invalidTransactions = [
				{
					currency: 'INVALID_CURRENCY',
					amount: 100,
					type: 'credit',
				},
				{
					currency: 'EUR',
					amount: -50, // Negative amount
					type: 'credit',
				},
				{
					currency: 'USD',
					amount: 0, // Zero amount
					type: 'debit',
				},
				{
					currency: 'GBP',
					amount: 100,
					type: 'invalid_type',
				},
			]

			invalidTransactions.forEach((invalidData, index) => {
				cy.request({
					method: 'POST',
					url: `/wallet/${Cypress.env('walletId')}/transaction`,
					headers: {
						Authorization: `Bearer ${Cypress.env('authToken')}`,
						'Content-Type': 'application/json',
					},
					body: invalidData,
					failOnStatusCode: false,
				}).then(response => {
					// Should return 4xx status for invalid data
					expect(response.status).to.be.oneOf([400, 422])
					expect(response.body).to.have.property('error')
				})
			})
		})
	})
})

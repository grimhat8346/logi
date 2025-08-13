// ***********************************************
// This example commands.js shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************

// Custom command to authenticate and get user token
Cypress.Commands.add(
	'authenticate',
	(
		username = Cypress.env('TEST_USERNAME'),
		password = Cypress.env('TEST_PASSWORD')
	) => {
		return cy
			.request({
				method: 'POST',
				url: '/user/login',
				headers: {
					'X-Service-Id': Cypress.env('SERVICE_ID'),
					'Content-Type': 'application/json',
				},
				body: {
					username: username,
					password: password,
				},
			})
			.then(response => {
				expect(response.status).to.eq(200)
				expect(response.body).to.have.property('token')
				expect(response.body).to.have.property('userId')
				expect(response.body.token).to.be.a('string')
				expect(response.body.userId).to.be.validUuid()

				// Store token and userId for subsequent requests
				Cypress.env('authToken', response.body.token)
				Cypress.env('userId', response.body.userId)

				return response.body
			})
	}
)

// Custom command to get user info and wallet ID
Cypress.Commands.add('getUserInfo', (userId = Cypress.env('userId')) => {
	return cy
		.request({
			method: 'GET',
			url: `/user/info/${userId}`,
			headers: {
				Authorization: `Bearer ${Cypress.env('authToken')}`,
				'Content-Type': 'application/json',
			},
		})
		.then(response => {
			expect(response.status).to.eq(200)
			expect(response.body).to.have.property('walletId')
			expect(response.body.walletId).to.be.validUuid()

			// Store walletId for subsequent requests
			Cypress.env('walletId', response.body.walletId)

			return response.body
		})
})

// Custom command to get wallet information
Cypress.Commands.add('getWallet', (walletId = Cypress.env('walletId')) => {
	return cy
		.request({
			method: 'GET',
			url: `/wallet/${walletId}`,
			headers: {
				Authorization: `Bearer ${Cypress.env('authToken')}`,
				'Content-Type': 'application/json',
			},
		})
		.then(response => {
			expect(response.status).to.eq(200)
			expect(response.body).to.have.property('walletId')
			expect(response.body).to.have.property('currencyClips')
			expect(response.body).to.have.property('createdAt')
			expect(response.body).to.have.property('updatedAt')

			return response.body
		})
})

// Custom command to create a transaction
Cypress.Commands.add(
	'createTransaction',
	(transactionData, walletId = Cypress.env('walletId')) => {
		return cy
			.request({
				method: 'POST',
				url: `/wallet/${walletId}/transaction`,
				headers: {
					Authorization: `Bearer ${Cypress.env('authToken')}`,
					'Content-Type': 'application/json',
				},
				body: transactionData,
			})
			.then(response => {
				expect(response.status).to.eq(200)
				expect(response.body).to.have.property('transactionId')
				expect(response.body).to.have.property('status')
				expect(response.body).to.have.property('createdAt')
				expect(response.body.transactionId).to.be.validUuid()
				expect(response.body.createdAt).to.be.validDateTime()

				return response.body
			})
	}
)

// Custom command to get transaction details
Cypress.Commands.add(
	'getTransaction',
	(transactionId, walletId = Cypress.env('walletId')) => {
		return cy
			.request({
				method: 'GET',
				url: `/wallet/${walletId}/transaction/${transactionId}`,
				headers: {
					Authorization: `Bearer ${Cypress.env('authToken')}`,
					'Content-Type': 'application/json',
				},
			})
			.then(response => {
				expect(response.status).to.eq(200)
				expect(response.body).to.have.property('transactionId')
				expect(response.body.transactionId).to.be.validUuid()

				return response.body
			})
	}
)

// Custom command to get transaction list
Cypress.Commands.add(
	'getTransactions',
	(params = {}, walletId = Cypress.env('walletId')) => {
		const queryParams = new URLSearchParams(params).toString()
		const url = queryParams
			? `/wallet/${walletId}/transactions?${queryParams}`
			: `/wallet/${walletId}/transactions`

		return cy
			.request({
				method: 'GET',
				url: url,
				headers: {
					Authorization: `Bearer ${Cypress.env('authToken')}`,
					'Content-Type': 'application/json',
				},
			})
			.then(response => {
				expect(response.status).to.eq(200)
				expect(response.body).to.have.property('transactions')
				expect(response.body).to.have.property('totalCount')
				expect(response.body).to.have.property('currentPage')
				expect(response.body).to.have.property('totalPages')

				return response.body
			})
	}
)

// Utility function to generate test data
Cypress.Commands.add('generateTestData', () => {
	const currencies = ['EUR', 'USD', 'GBP', 'JPY']
	const randomCurrency =
		currencies[Math.floor(Math.random() * currencies.length)]
	const randomAmount = Math.floor(Math.random() * 1000) + 1
	const transactionType = Math.random() > 0.5 ? 'credit' : 'debit'

	return {
		currency: randomCurrency,
		amount: randomAmount,
		type: transactionType,
	}
})

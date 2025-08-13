// ***********************************************************
// This example support/e2e.js is processed and
// loaded automatically before your test files.
//
// This is a great place to put global configuration and
// behavior that modifies Cypress.
//
// You can change the location of this file or turn off
// automatically serving support files with the
// 'supportFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/configuration
// ***********************************************************

// Import commands.js using ES2015 syntax:
import './commands'

// Alternatively you can use CommonJS syntax:
// require('./commands')

// Global test data and utilities
Cypress.env('SERVICE_ID', 'test-service-id')
Cypress.env('TEST_USERNAME', 'john.doe@example.com')
Cypress.env('TEST_PASSWORD', 'testpass123')

// Custom assertions for API responses
chai.Assertion.addMethod('validUuid', function () {
	const uuid = this._obj
	const uuidRegex =
		/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
	this.assert(
		uuidRegex.test(uuid),
		`expected #{this} to be a valid UUID`,
		`expected #{this} to not be a valid UUID`,
		uuid
	)
})

chai.Assertion.addMethod('validDateTime', function () {
	const dateTime = this._obj
	const date = new Date(dateTime)
	this.assert(
		!isNaN(date.getTime()),
		`expected #{this} to be a valid date-time string`,
		`expected #{this} to not be a valid date-time string`,
		dateTime
	)
})

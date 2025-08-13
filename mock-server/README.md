# Wallet API Mock Server

A Node.js Express server that mocks the Wallet API described in the Swagger specification. This server provides all the endpoints needed for testing the wallet transaction functionality.

## Features

- ✅ **Complete API Implementation**: All endpoints from the Swagger spec
- ✅ **JWT Authentication**: Secure token-based authentication
- ✅ **Realistic Transaction Processing**: Simulates external service delays
- ✅ **Multi-currency Support**: Handles different currencies with separate balance tracking
- ✅ **Pending Transaction Handling**: Simulates slow external service responses
- ✅ **Pagination & Filtering**: Transaction history with date range and pagination
- ✅ **Security Headers**: CORS, Helmet, and proper error handling
- ✅ **Mock Data**: Pre-configured test user and wallet

## Quick Start

### 1. Install Dependencies

```bash
cd mock-server
npm install
```

### 2. Start the Server

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

### 3. Test the API

The server automatically creates a test user with these credentials:

- **Username**: `john.doe@example.com` (or use the generated user ID)
- **Password**: `testpass123`
- **Service ID**: Any value (e.g., `test-service-id`)

## API Endpoints

### Authentication

#### POST `/user/login`

Authenticate and get JWT token.

**Headers:**

```
X-Service-Id: your-service-id
Content-Type: application/json
```

**Body:**

```json
{
	"username": "john.doe@example.com",
	"password": "testpass123"
}
```

**Response:**

```json
{
	"token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
	"refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
	"expiry": "2024-11-01T01:00:00Z",
	"userId": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

### User Management

#### GET `/user/info/{userId}`

Get user information.

**Headers:**

```
Authorization: Bearer <token>
```

### Wallet Operations

#### GET `/wallet/{walletId}`

Get wallet information and balances.

**Headers:**

```
Authorization: Bearer <token>
```

**Response:**

```json
{
	"walletId": "123e4567-e89b-12d3-a456-426614174000",
	"currencyClips": [
		{
			"currency": "EUR",
			"balance": 100.5,
			"lastTransaction": "2024-11-04T12:34:56Z",
			"transactionCount": 1
		}
	],
	"createdAt": "2024-11-01T00:00:00Z",
	"updatedAt": "2024-11-04T12:34:56Z"
}
```

#### POST `/wallet/{walletId}/transaction`

Process a transaction (credit or debit).

**Headers:**

```
Authorization: Bearer <token>
Content-Type: application/json
```

**Body:**

```json
{
	"currency": "EUR",
	"amount": 100.5,
	"type": "credit"
}
```

**Response (Immediate):**

```json
{
	"transactionId": "123e4567-e89b-12d3-a456-426614174000",
	"status": "finished",
	"outcome": "approved",
	"createdAt": "2024-11-15T05:30:00Z",
	"updatedAt": "2024-11-15T05:30:00Z"
}
```

**Response (Pending):**

```json
{
	"transactionId": "123e4567-e89b-12d3-a456-426614174000",
	"status": "pending",
	"createdAt": "2024-11-15T05:30:00Z"
}
```

#### GET `/wallet/{walletId}/transaction/{transactionId}`

Get transaction details.

**Headers:**

```
Authorization: Bearer <token>
```

#### GET `/wallet/{walletId}/transactions`

Get transaction history with pagination and date filtering.

**Headers:**

```
Authorization: Bearer <token>
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `startDate` (optional): Start date filter (ISO 8601)
- `endDate` (optional): End date filter (ISO 8601)

**Response:**

```json
{
	"transactions": [
		{
			"transactionId": "123e4567-e89b-12d3-a456-426614174000",
			"currency": "EUR",
			"amount": 100.5,
			"type": "credit",
			"status": "finished",
			"outcome": "approved",
			"createdAt": "2024-11-15T05:30:00Z",
			"updatedAt": "2024-11-15T05:30:00Z"
		}
	],
	"totalCount": 1,
	"currentPage": 1,
	"totalPages": 1
}
```

### Health Check

#### GET `/health`

Check server status.

**Response:**

```json
{
	"status": "healthy",
	"timestamp": "2024-11-15T05:30:00Z",
	"uptime": 123.456
}
```

## Transaction Processing Logic

### Immediate vs Pending Responses

The server simulates external service delays:

- **Immediate Response** (< 1 second): Transaction processed immediately
- **Pending Response** (≥ 1 second): Transaction marked as pending, completed asynchronously

### Approval Logic

- **Credit transactions**: Always approved (unless external service denies)
- **Debit transactions**: Approved only if sufficient funds available

### Balance Management

- Each currency has its own balance (currency clip)
- Balances cannot go negative
- New currencies are created automatically on first credit transaction

## Testing Examples

### 1. Login and Get Token

```bash
curl -X POST http://localhost:3000/user/login \
  -H "Content-Type: application/json" \
  -H "X-Service-Id: test-service-id" \
  -d '{
    "username": "john.doe@example.com",
    "password": "testpass123"
  }'
```

### 2. Get Wallet Information

```bash
curl -X GET http://localhost:3000/wallet/{walletId} \
  -H "Authorization: Bearer {token}"
```

### 3. Make a Credit Transaction

```bash
curl -X POST http://localhost:3000/wallet/{walletId}/transaction \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer {token}" \
  -d '{
    "currency": "EUR",
    "amount": 100.50,
    "type": "credit"
  }'
```

### 4. Check Transaction Status

```bash
curl -X GET http://localhost:3000/wallet/{walletId}/transaction/{transactionId} \
  -H "Authorization: Bearer {token}"
```

## Environment Variables

- `PORT`: Server port (default: 3000)
- `JWT_SECRET`: JWT signing secret (default: development secret)

## Development

### Project Structure

```
mock-server/
├── package.json          # Dependencies and scripts
├── server.js            # Main server file
└── README.md            # This file
```

### Available Scripts

- `npm start`: Start the server
- `npm run dev`: Start with nodemon (auto-restart on changes)
- `npm test`: Run tests (not implemented yet)

## Security Features

- **JWT Authentication**: Secure token-based auth
- **Helmet**: Security headers
- **CORS**: Cross-origin resource sharing
- **Input Validation**: Request validation and sanitization
- **Error Handling**: Proper error responses
- **Rate Limiting**: Can be added if needed

## Mock Data

The server initializes with:

- One test user with credentials
- One empty wallet
- All data stored in memory (resets on server restart)

## Notes

- This is a mock server for testing purposes
- Data is stored in memory and resets on server restart
- JWT secret should be changed in production
- External service simulation is randomized for realistic testing

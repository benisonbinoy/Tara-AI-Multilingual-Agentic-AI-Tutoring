# FYP Multi-Language Tutor - Backend

This is the backend server for the FYP Multi-Language Tutor application, built with Node.js and Express.

## Features

- ✅ Express.js server setup
- ✅ CORS enabled for frontend communication
- ✅ Security headers with Helmet
- ✅ Request logging with Morgan
- ✅ Environment configuration with dotenv
- ✅ Nodemon for development hot reload
- ✅ Basic route structure (auth, users, courses)
- ✅ Error handling middleware
- ✅ Health check endpoint

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Navigate to the backend directory:
   ```bash
   cd BACKEND
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy environment file:
   ```bash
   cp .env.example .env
   ```

4. Update the `.env` file with your configuration

### Running the Server

#### Development Mode (with nodemon):
```bash
npm run dev
```

#### Production Mode:
```bash
npm start
```

The server will start on `http://localhost:5000` (or the port specified in your `.env` file).

## API Endpoints

### Health Check
- `GET /health` - Server health status

### Authentication Routes
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration  
- `POST /api/auth/logout` - User logout

### User Routes
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Course Routes
- `GET /api/courses` - Get all courses
- `GET /api/courses/:id` - Get course by ID
- `POST /api/courses` - Create new course
- `PUT /api/courses/:id` - Update course
- `DELETE /api/courses/:id` - Delete course

## Project Structure

```
BACKEND/
├── controller/           # Business logic
│   └── userController.js
├── model/               # Data models
│   └── User.js
├── routes/              # API routes
│   ├── auth.js
│   ├── users.js
│   └── courses.js
├── .env                 # Environment variables
├── .env.example         # Environment template
├── package.json         # Dependencies and scripts
└── server.js           # Main server file
```

## Next Steps

1. **Database Integration**: Add MongoDB/PostgreSQL/MySQL
2. **Authentication**: Implement JWT authentication
3. **Validation**: Add request validation middleware
4. **Testing**: Add unit and integration tests
5. **Documentation**: Add Swagger/OpenAPI documentation
6. **Logging**: Enhanced logging with Winston
7. **Rate Limiting**: Add rate limiting middleware

## Connecting to Frontend

Your frontend can connect to this backend at:
- Development: `http://localhost:5000`
- API Base URL: `http://localhost:5000/api`

Example fetch request from frontend:
```javascript
// From your Next.js frontend
const response = await fetch('http://localhost:5000/api/users');
const users = await response.json();
```

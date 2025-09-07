# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> Think carefully and implement the most concise solution that changes as little code as possible.

## Project Overview

MongoDB数据透视分析工具 - A full-stack MongoDB data pivot analysis tool with Docker containerization.

**Architecture**: Frontend (HTML/CSS/JS SPA) + Backend (FastAPI) + MongoDB

## Development Commands

```bash
# Start services
docker-compose up -d

# Stop services  
docker-compose down

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Rebuild containers
docker-compose build --no-cache
```

## Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit .env to configure:
# - BACKEND_PORT (default: 7002)
# - FRONTEND_PORT (default: 5163) 
# - MONGO_URI (MongoDB connection string)
# - MONGO_DB (database name)
# - ALLOWED_COLLECTIONS (comma-separated collection names)
```

## Code Architecture

### Backend (`/backend`)
- **Entry**: `app.py` - FastAPI application with CORS middleware
- **Core Modules**:
  - `db.py` - MongoDB connection and collection operations
  - `models.py` - Pydantic models for request/response
  - `utils.py` - Document flattening and data processing utilities
  - `prefs.py` - User preference storage for pivot configurations

### Frontend (`/frontend`)
- **Structure**: Pure HTML/CSS/JS single-page application
- **Key Files**:
  - `index.html` - Main interface with drag-drop field configuration
  - `js/app.js` - Core application logic
  - **No build process required** - served directly by nginx

### API Endpoints
- `GET /collections` - List available MongoDB collections
- `POST /query` - Execute pivot query with row/column/value fields
- `POST /upload` - Upload CSV/Excel files for analysis
- `GET /prefs/{user_id}` - Load saved pivot configurations
- `POST /prefs/{user_id}` - Save pivot configurations

## Key Implementation Details

- **Data Processing**: Documents are flattened using `utils.flatten_doc()` to handle nested MongoDB structures
- **File Upload**: Supports CSV, Excel (.xlsx, .xls) with automatic encoding detection
- **Pivot Calculation**: Server-side aggregation using pandas for performance
- **Error Handling**: Comprehensive error handling for MongoDB operations and file processing
- **CORS**: Enabled for all origins in development (configurable in production)

## Testing Approach

No automated tests are currently implemented. Manual testing required for:
- MongoDB connection and data queries
- File upload functionality  
- Pivot table calculations
- Frontend UI interactions

## Common Issues & Solutions

- **MongoDB Connection**: Ensure `host.docker.internal` is accessible from Docker containers
- **File Upload Size**: Limited by nginx client_max_body_size (adjust in frontend/nginx.conf)
- **Memory Usage**: Large datasets may require backend memory tuning in docker-compose.yml
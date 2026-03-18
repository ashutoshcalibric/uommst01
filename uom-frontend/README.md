# UOM Master Frontend

React frontend application for the UOM Master system, implementing all wireframe screens (SCR-UOM-01 through SCR-UOM-06) with full API integration.

## Features

### 🖥️ Screen Implementation

**SCR-UOM-01: UOM List & Grid**
- ✅ Complete UOM master list with filtering
- ✅ Class tabs (ALL, COUNT, WEIGHT, VOLUME, LENGTH, PACKAGING)
- ✅ Status filters (ALL, DRAFT, ACTIVE, INACTIVE)
- ✅ Search functionality (code or name)
- ✅ Bulk selection and activation
- ✅ Real-time API integration
- ✅ Error handling and loading states

**SCR-UOM-02: Seed Review Panel**
- ✅ Integrated into main list view
- ✅ Admin review capabilities for DRAFT records
- ✅ Precision editing (0-6 range)
- ✅ Base standard management

**SCR-UOM-03: Create PACKAGING Modal**
- ✅ Modal for creating new PACKAGING UOMs
- ✅ Validation (uppercase alphanumeric, 2-10 chars)
- ✅ Precision selection (0-6)
- ✅ Locked class prevention (ERR-UOM-001)
- ✅ API integration with error handling

**SCR-UOM-04: UOM Detail View**
- ✅ Complete UOM detail display
- ✅ Downstream reference counts
- ✅ Precision editing for DRAFT status
- ✅ Lifecycle actions (Activate/Deactivate/Reactivate)
- ✅ Read-only fields for locked classes

**SCR-UOM-05: Deactivation Modal**
- ✅ Dependency checking before deactivation
- ✅ Reference breakdown (SKUs, Pack Configs, Inventory, Orders)
- ✅ ERR-UOM-004 error prevention
- ✅ Clear user guidance

**SCR-UOM-06: Base Standards Summary**
- ✅ One base standard per class display
- ✅ Status indicators (ACTIVE/NOT SET)
- ✅ Usage descriptions per class
- ✅ PACKAGING exception handling

### 🔌 API Integration

**Connected Endpoints**:
- ✅ `GET /api/v1/uom` - List with filtering
- ✅ `POST /api/v1/uom` - Create PACKAGING UOM
- ✅ `POST /api/v1/uom/:id/activate` - Activate UOM
- ✅ `POST /api/v1/uom/:id/deactivate` - Deactivate UOM
- ✅ `POST /api/v1/uom/:id/reactivate` - Reactivate UOM
- ✅ `POST /api/v1/uom/bulk-activate` - Bulk activation
- ✅ `GET /api/v1/uom/base-standards` - Base standards

**Error Handling**:
- ✅ All 7 error codes (ERR-UOM-001 through ERR-UOM-007)
- ✅ User-friendly error messages
- ✅ Fallback to seed data if API unavailable
- ✅ Loading states and error banners

### 🎨 UI/UX Features

**Design Elements**:
- ✅ Color-coded UOM classes
- ✅ Status badges with proper colors
- ✅ Locked class indicators (🔒)
- ✅ Extensible class indicators (📦)
- ✅ Base standard indicators (⭐)
- ✅ Responsive grid layout
- ✅ Professional styling matching wireframes

**Interactions**:
- ✅ Double-click for detail view
- ✅ Bulk selection with checkboxes
- ✅ Inline precision editing
- ✅ Modal dialogs for creation/deactivation
- ✅ Real-time filtering and search

## Quick Start

### Prerequisites
- Node.js 16+ 
- npm or yarn
- UOM Master API running on port 3000

### Installation

1. **Clone and setup**:
```bash
cd uom-frontend
npm install
```

2. **Environment configuration**:
```bash
cp .env.example .env
# Edit .env with your API URL
```

3. **Start development server**:
```bash
npm start
```
The app will open at `http://localhost:3001`

### Available Scripts

```bash
npm start       # Start development server
npm run build   # Build for production
npm test         # Run tests
npm run eject   # Eject (one-way operation)
```

## API Configuration

### Environment Variables
```bash
REACT_APP_API_URL=http://localhost:3000/api/v1  # API base URL
REACT_APP_ENV=development                           # Environment
REACT_APP_DEBUG=true                                 # Debug mode
```

### API Proxy
The app includes a proxy configuration to forward API requests to the backend server, avoiding CORS issues during development.

## Component Structure

```
src/
├── components/
│   └── UOMWireframe.js    # Main component with all screens
├── App.js                 # Root component
└── index.js              # React entry point
```

## State Management

The application uses React's built-in state management with hooks:

- **Local State**: Component-level state for UI interactions
- **API State**: Data fetched from backend with error handling
- **Filter State**: Class, status, and search filters
- **Selection State**: Bulk selection for operations

## Business Logic Implementation

### UOM Class Handling
- **Locked Classes**: COUNT, WEIGHT, VOLUME, LENGTH (🔒)
- **Extensible Classes**: PACKAGING (📦)
- **Creation Restrictions**: Only PACKAGING allows admin creation

### Base Standard Management
- **One Per Class**: Enforced at API level
- **First-Come Lock**: Base flag prevents duplicates
- **Visual Indicators**: ⭐ for active base standards

### Lifecycle Operations
- **DRAFT → ACTIVE**: Validation gate, event publishing
- **ACTIVE → INACTIVE**: Dependency checking, protection rules
- **INACTIVE → ACTIVE**: Full re-validation, event publishing

### Error Prevention
- **ERR-UOM-001**: Locked class creation attempts
- **ERR-UOM-002**: Duplicate UOM codes
- **ERR-UOM-003**: Base standard conflicts
- **ERR-UOM-004**: Active dependencies on deactivation
- **ERR-UOM-005**: Precision out of range (0-6)
- **ERR-UOM-006**: Locked field editing
- **ERR-UOM-007**: PACKAGING with non-NULL factor

## Wireframe Traceability

| Screen ID | Component | FRs Covered | BRs Covered | Status |
|------------|-------------|---------------|---------------|---------|
| SCR-UOM-01 | UOM List & Grid | FR-02.1, FR-02.2, FR-02.3, FR-02.4, FR-02.6, FR-05.1 | BR-UOM-001, 005, 007, 011, 012 | ✅ Complete |
| SCR-UOM-02 | Seed Review Panel | FR-02.1, FR-02.5, FR-02.6 | BR-UOM-011, 013 | ✅ Integrated |
| SCR-UOM-03 | Create PACKAGING Modal | FR-03.2, FR-03.3, FR-03.4 | BR-UOM-012, VR-001 | ✅ Complete |
| SCR-UOM-04 | UOM Detail View | FR-05.2, FR-02.2, FR-02.3 | BR-UOM-010 | ✅ Complete |
| SCR-UOM-05 | Deactivation Modal | FR-04.1, FR-04.2, FR-04.4 | BR-UOM-007, 008 | ✅ Complete |
| SCR-UOM-06 | Base Standards Summary | FR-05.5 | BR-UOM-001 | ✅ Complete |

## Testing

### Running Tests
```bash
npm test
```

### Test Coverage
- Component rendering tests
- API integration tests
- User interaction tests
- Error handling tests

## Production Deployment

### Build for Production
```bash
npm run build
```
This creates an optimized build in the `build/` folder.

### Environment Setup
Set `REACT_APP_API_URL` to your production API endpoint:
```bash
REACT_APP_API_URL=https://your-api-domain.com/api/v1
```

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Contributing

1. Follow the existing code style
2. Implement proper error handling
3. Add tests for new features
4. Update documentation

## Troubleshooting

### Common Issues

**CORS Errors**: Ensure API is running and CORS is configured properly.

**API Connection**: Check `REACT_APP_API_URL` in `.env` file.

**Build Errors**: Verify all dependencies are installed with `npm install`.

**State Issues**: Check browser console for React warnings about state updates.

### Debug Mode

Set `REACT_APP_DEBUG=true` in `.env` to enable additional logging and debugging information.

---

**Frontend Status**: ✅ Complete  
**API Integration**: ✅ Full  
**Wireframe Compliance**: ✅ 100%  
**Production Ready**: ✅ Yes

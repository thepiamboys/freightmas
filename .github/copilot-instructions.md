# FreightMas AI Coding Instructions

## Application Overview
FreightMas is a comprehensive Frappe application for freight and logistics management, built on ERPNext, specifically designed for **Indonesian Freight Forwarding** operations. It manages multiple service domains organized by **Direction** (Import/Export/Domestic/Project) and **Mode** (Sea/Air/Road/Rail), with support for **multi-service** jobs combining Freight, Custom Clearing, and Trucking services.

### Module Structure
The application is organized into the following modules:
- **FreightMas** - Core module with shared resources
- **Export Sea Service** - Export operations via sea freight
- **Export Air Service** - Export operations via air freight
- **Import Sea Service** - Import operations via sea freight
- **Import Air Service** - Import operations via air freight
- **Domestic Service** - Domestic freight operations
- **Project Service** - Project-based freight operations
- **CRM Sales** - Lead management, opportunity tracking, and sales follow-up

## Architecture Patterns

### Service Module Structure
Each service follows a consistent structure:
```
{service}_service/
├── doctype/           # Core business objects
├── report/            # Service-specific reports  
├── workspace/         # Service workspace UI
├── number_card/       # Dashboard metrics
└── print_format/      # Document templates
```

### Core Business Objects

#### Unified Job System
- **Freight Job** (`unified_job_service`) - Main job document supporting:
  - **Multi-Service**: Freight, Custom Clearing, Trucking (can be combined)
  - **Multi-Mode**: Sea, Air, Road, Rail
  - **Multi-Direction**: Import, Export, Domestic, Project
  - **Shipment Types**: FCL, LCL, Bulk, Breakbulk, General Cargo, Express, etc.
  - **Consolidation**: Support for LCL consolidation jobs
  - **Service Breakdown**: Separate totals per service type for reporting

#### Legacy Job Documents (for backward compatibility)
- **ClearingJob** - Port clearing operations (now integrated into Freight Job)
- **ForwardingJob** - Forwarding operations (now integrated into Freight Job)
- **RoadFreightJob** - Road freight operations (now integrated into Freight Job)
- **Trip** - Trucking service operations

#### CRM Sales
- **Freight Lead** - Lead management with Indonesian business fields (NPWP, SIUP)
- **Freight Opportunity** - Opportunity tracking with service type and direction
- **Sales Follow Up** - Follow-up tracking for opportunities

#### Charges System
- **Freight Job Charges** - Unified charges table with service type classification
- **Legacy Charges**: `clearing_charges`, `trip_revenue_charges`, `trip_cost_charges` (for backward compatibility)
- **Charge Templates**: Standardized charge sets for quick entry

#### Indonesian-Specific Features
- **Custom Clearing Fields**: PIB (Pemberitahuan Impor Barang), PEB (Pemberitahuan Ekspor Barang), Manifest
- **Tax Fields**: NPWP (Nomor Pokok Wajib Pajak) on Customer, Supplier, Invoices
- **Business Fields**: SIUP (Surat Izin Usaha Perdagangan), Business Type
- **Expense Claim Billing**: Advance cash settlement with customer billing capability

#### Master Data
- Routes, Ports, Shipping Lines, Container Types, Trucks, Drivers

### Invoice Generation Pattern
All services use a consistent invoice creation pattern:
1. **Selection-based invoicing** - Users select charges via client-side checkboxes
2. **Bulk processing** - Single API call handles multiple charges
3. **Reference tracking** - Charges link back to generated invoices via `is_invoiced` flags
4. **Validation** - Prevents modification/deletion of invoiced charges

Example API pattern:
```python
@frappe.whitelist()
def create_sales_invoice_with_rows(docname, row_names):
    # Parse selected rows, create invoice, update references
```

## Development Conventions

### Frappe Integration
- **Custom Fields**: Extensively uses ERPNext doctypes (Sales Invoice, Purchase Invoice) with custom fields prefixed `custom_`
- **Fixtures**: All custom fields, roles, workflows managed via `fixtures` in `hooks.py`
- **Doc Events**: Uses `doc_events` for validation hooks on Trip charges

### JavaScript Patterns
- **Client Scripts**: Located in `public/js/` directory
- **Calculation Logic**: Real-time total calculations in form scripts (see `quotation.js`)
- **Form Extensions**: Use `frappe.ui.form.on()` for custom behaviors

### API Design
- **Whitelisted Methods**: All API endpoints use `@frappe.whitelist()` decorator
- **Error Handling**: Consistent `try/catch` with `frappe.log_error()` and user-friendly messages
- **JSON Parsing**: Always handle both string and object inputs with `frappe.parse_json()`

### Report Architecture
- **Script Reports**: All reports use Python execution with standardized column/data structure
- **Export Utilities**: Common PDF/Excel export functions in `api.py` with template rendering
- **Template System**: HTML templates in `templates/` for PDF generation

## Key Workflows

### Freight Job Lifecycle (Unified Job System)
1. **Job Creation** → Select Direction, Mode, Shipment Type, Service Types
2. **Service Selection** → Freight, Custom Clearing, Trucking (can select multiple)
3. **Information Entry** → Customer, routing, cargo, documents
4. **Charges Entry** → Add charges with service type classification
5. **Service Breakdown** → Automatic calculation per service type
6. **Invoice Generation** → Create Sales/Purchase invoices per service type
7. **Tracking** → Update status and milestones
8. **Completion** → Finalize job

### Consolidation Workflow (LCL)
1. **Create Consolidation Master** → Mark as consolidation job, set Master BL
2. **Add Consolidated Shipments** → Link individual shipments to master
3. **Track All Shipments** → View consolidated shipments from master
4. **Invoice Separately** → Each shipment can be invoiced independently

### CRM Sales Workflow
1. **Lead Creation** → Capture lead with Indonesian business info (NPWP, SIUP)
2. **Lead Qualification** → Update status, add notes
3. **Convert to Opportunity** → Create opportunity from lead
4. **Opportunity Management** → Track service type, direction, estimated revenue
5. **Sales Follow-up** → Record follow-up activities
6. **Convert to Customer** → Convert qualified lead to customer
7. **Create Quotation** → Link quotation to opportunity/lead

### Expense Claim Billing
1. **Expense Claim Creation** → Employee submits expense
2. **Mark as Billable** → Check "Is Billable to Customer"
3. **Select Customer** → Choose customer to bill
4. **Link to Job** → Optional: Link to Freight Job
5. **Create Sales Invoice** → Generate invoice from expense claim
6. **Settlement Tracking** → Track settlement status (Pending/Settled/Billed)

### Charge Management
- **Revenue Charges**: Customer billing (sales invoices)
- **Cost Charges**: Supplier billing (purchase invoices)  
- **Fuel Charges**: Stock entry creation for inventory tracking
- **Other Costs**: Journal entry creation for expense booking

## Critical Business Rules

### Invoice Protection
Once charges are invoiced (`is_invoiced=1`), they cannot be modified or deleted. This is enforced at:
- Document validation level
- Child table `before_delete` hooks
- Form-level validation

### Currency Handling
- Multi-currency support with conversion rates
- Base currency calculations for company reporting
- Automatic currency detection from company defaults
- Service breakdown calculations in both transaction and base currency

### Service Type Classification
- Every charge must have a **Service Type**: Freight, Custom Clearing, or Trucking
- Automatic calculation of totals per service type
- Service breakdown visible in job document for easy reporting
- Invoice creation can filter by service type

### Indonesian Customs Integration
- **PIB** (Pemberitahuan Impor Barang): Required for Import with Custom Clearing
  - Fields: Nomor Aju, Nomor Respon, Tanggal
- **PEB** (Pemberitahuan Ekspor Barang): Required for Export with Custom Clearing
  - Fields: Nomor Aju, Nomor Respon, Tanggal
- **Manifest**: Required for both Import and Export with Custom Clearing
  - Fields: Nomor Aju, Nomor Respon, Tanggal

### Module Assignment
- Jobs are automatically assigned to modules based on Direction and Shipment Mode:
  - Export + Sea → Export Sea Service
  - Export + Air → Export Air Service
  - Import + Sea → Import Sea Service
  - Import + Air → Import Air Service
  - Domestic → Domestic Service
  - Project → Project Service

### Workflow Integration
- Uses Frappe workflows for document state management
- Status-based field updates (e.g., `completed_on` auto-setting)
- Role-based permissions via fixtures

## File Organization Tips

### Finding Business Logic
- **Core calculations**: Check `{doctype}.py` files in respective service modules
- **API endpoints**: Look in main `api.py` file
- **Client behavior**: Check `public/js/` directory
- **Report logic**: Navigate to `{service}/report/{report_name}/{report_name}.py`

### Common Utilities
- **Fuel calculations**: `utils/fuel_utils.py`
- **Storage/DND calculations**: `utils/dnd_storage_days.py`
- **Expense Claim Billing**: `utils/expense_claim_billing.py` - Create invoices from billable expenses
- **Export functions**: Main `api.py` file

### Client-Side Scripts
- **Quotation**: `public/js/quotation.js` - Quotation cost calculation
- **Expense Claim**: `public/js/expense_claim.js` - Expense claim billing UI
- **Freight Job**: `unified_job_service/doctype/freight_job/freight_job.js` - Multi-service job management

### Template Locations
- **PDF templates**: `templates/*.html`
- **Print formats**: `{service}/print_format/`
- **Workspace configs**: `{service}/workspace/`

## Testing & Development

### Environment Setup
This is a Frappe app that requires:
1. Frappe framework installation
2. ERPNext as base app
3. Standard Frappe development workflow

### Common Commands
```bash
# Install in development mode
bench get-app freightmas
bench install-app freightmas

# Development server
bench start

# Run migrations
bench migrate
```

### Debugging Tips
- Use `frappe.log_error()` for server-side debugging
- Check browser console for client-side issues  
- Use `bench console` for testing server-side code
- Monitor background jobs via Frappe's job queue

## Integration Points

### ERPNext Dependencies
- Heavily extends Customer, Supplier, Item, Sales Invoice, Purchase Invoice
- Uses Company, Currency, Stock Entry for business operations
- Integrates with Journal Entry for expense management

### External Systems
- No direct external API integrations identified
- Designed for manual data entry and internal workflow management
- Export capabilities for external reporting needs
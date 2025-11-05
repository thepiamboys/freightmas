# FreightMas

Freight Management System for Indonesian Freight Forwarding Operations

## Overview

FreightMas is a comprehensive Frappe application built on ERPNext, specifically designed for freight forwarding operations in Indonesia. It provides a unified job management system that supports multiple services (Freight, Custom Clearing, Trucking) across different modes (Sea, Air, Road, Rail) and directions (Import, Export, Domestic, Project).

## Features

### Unified Job Management
- **Multi-Service Support**: Combine Freight, Custom Clearing, and Trucking services in a single job
- **Multi-Mode**: Support for Sea, Air, Road, and Rail transportation
- **Service Breakdown**: Automatic calculation and reporting per service type
- **Shipment Types**: FCL, LCL, Bulk, Breakbulk, General Cargo, Express, etc.
- **Consolidation**: LCL consolidation job management

### Indonesian Freight Forwarding Features
- **Customs Documentation**: PIB (Import), PEB (Export), and Manifest tracking
- **Tax Integration**: NPWP fields on Customer, Supplier, and Invoices
- **Business Information**: SIUP, Business Type fields for Indonesian companies
- **Expense Claim Billing**: Advance cash settlement with customer billing capability

### CRM Sales
- **Lead Management**: Capture and qualify leads with Indonesian business information
- **Opportunity Tracking**: Track opportunities with service type and direction
- **Sales Follow-up**: Record and manage follow-up activities
- **Customer Conversion**: Convert qualified leads to customers

### Financial Management
- **Multi-Currency**: Support for multiple currencies with automatic conversion
- **Service Breakdown**: Separate revenue, cost, and profit per service type
- **Invoice Generation**: Create Sales and Purchase invoices from charges
- **Expense Tracking**: Track and bill expenses to customers

## Modules

1. **FreightMas** - Core module with shared resources
2. **Export Sea Service** - Export operations via sea freight
3. **Export Air Service** - Export operations via air freight
4. **Import Sea Service** - Import operations via sea freight
5. **Import Air Service** - Import operations via air freight
6. **Domestic Service** - Domestic freight operations
7. **Project Service** - Project-based freight operations
8. **CRM Sales** - Lead and opportunity management

## Installation

```bash
# Install in development mode
bench get-app freightmas
bench install-app freightmas

# Run migrations
bench migrate

# Start development server
bench start
```

## Usage

### Creating a Freight Job

1. Navigate to the appropriate module (e.g., Export Sea Service)
2. Create a new Freight Job
3. Select Direction (Import/Export/Domestic/Project)
4. Select Shipment Mode (Sea/Air/Road/Rail)
5. Select Shipment Type (FCL/LCL/Bulk/etc.)
6. Select Service Types (Freight, Custom Clearing, Trucking)
7. Fill in customer, routing, and cargo information
8. Add charges with appropriate Service Type
9. View service breakdown totals
10. Create invoices as needed

### Consolidation (LCL)

1. Create a Freight Job with Shipment Type = LCL
2. Check "Is Consolidation Job" for master job
3. Enter Master BL Number
4. Create individual shipments and link to consolidation master
5. Track all consolidated shipments from master job

### CRM Sales

1. Create Freight Lead with Indonesian business information
2. Qualify and convert to Opportunity
3. Track sales follow-ups
4. Convert qualified lead to Customer
5. Create Quotation linked to Opportunity

## License

MIT License - See license.txt for details

## Support

For issues and questions, please contact: info@zvomaita.co.zw

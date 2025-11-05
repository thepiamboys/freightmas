# Copyright (c) 2025, Zvomaita Technologies (Pvt) Ltd
# For license information, please see license.txt

"""
Utility functions for Expense Claim Billing and Advance Cash Settlement
"""

import frappe
from frappe.utils import nowdate, flt
from frappe import _


@frappe.whitelist()
def create_sales_invoice_from_expense_claim(expense_claim_name):
    """
    Create Sales Invoice from Expense Claim if it's billable to customer
    
    Args:
        expense_claim_name: Name of the Expense Claim
        
    Returns:
        Sales Invoice name
    """
    expense_claim = frappe.get_doc("Expense Claim", expense_claim_name)
    
    # Validate expense claim
    if expense_claim.docstatus != 1:
        frappe.throw(_("Expense Claim must be submitted before creating Sales Invoice"))
    
    if not expense_claim.is_billable_to_customer:
        frappe.throw(_("This Expense Claim is not marked as billable to customer"))
    
    if not expense_claim.customer_to_bill:
        frappe.throw(_("Please select Customer to Bill"))
    
    if expense_claim.sales_invoice_reference:
        frappe.throw(_("Sales Invoice already created: {0}").format(expense_claim.sales_invoice_reference))
    
    # Get job reference for linking
    job_reference = None
    job_type = None
    
    if expense_claim.clearing_job_reference:
        job_reference = expense_claim.clearing_job_reference
        job_type = "Clearing"
        job = frappe.get_doc("Clearing Job", job_reference)
        currency = job.currency
        conversion_rate = job.conversion_rate or 1.0
        direction = job.direction
    elif expense_claim.forwarding_job_reference:
        job_reference = expense_claim.forwarding_job_reference
        job_type = "Forwarding"
        job = frappe.get_doc("Forwarding Job", job_reference)
        currency = job.currency
        conversion_rate = job.conversion_rate or 1.0
        direction = job.direction
    elif expense_claim.road_freight_job_reference:
        job_reference = expense_claim.road_freight_job_reference
        job_type = "Road Freight"
        job = frappe.get_doc("Road Freight Job", job_reference)
        currency = job.currency
        conversion_rate = job.conversion_rate or 1.0
        direction = job.direction
    else:
        currency = frappe.db.get_value("Company", expense_claim.company, "default_currency")
        conversion_rate = 1.0
        direction = expense_claim.direction
    
    # Create Sales Invoice
    si = frappe.new_doc("Sales Invoice")
    si.customer = expense_claim.customer_to_bill
    si.company = expense_claim.company
    si.set_posting_time = 1
    si.posting_date = nowdate()
    si.currency = currency
    si.conversion_rate = conversion_rate
    
    # Set job reference
    if job_reference:
        if job_type == "Clearing":
            si.clearing_job_reference = job_reference
            si.is_clearing_invoice = 1
        elif job_type == "Forwarding":
            si.forwarding_job_reference = job_reference
            si.is_forwarding_invoice = 1
        elif job_type == "Road Freight":
            si.road_freight_job_reference = job_reference
            si.is_road_freight_invoice = 1
    
    # Set direction
    if direction and si.meta.get_field("direction"):
        si.direction = direction
    
    # Add expense claim items as invoice items
    for expense in expense_claim.expenses:
        # Get item code from expense type (if it's an Item)
        item_code = None
        if frappe.db.exists("Item", expense.expense_type):
            item_code = expense.expense_type
        else:
            # If expense type is not an Item, use a default item or create a service item
            # For now, we'll use the expense_type as description
            item_code = expense.expense_type
        
        si.append("items", {
            "item_code": item_code,
            "description": expense.description or expense.expense_type,
            "qty": expense.quantity or 1,
            "rate": expense.sanctioned_amount or expense.amount,
            "uom": expense.uom or "Unit"
        })
    
    # Set remarks
    si.remarks = f"Expense Claim {expense_claim_name} - {expense_claim.employee_name or expense_claim.employee}"
    if job_reference:
        si.remarks += f" (Job: {job_reference})"
    
    si.insert()
    
    # Update expense claim
    expense_claim.sales_invoice_reference = si.name
    expense_claim.settlement_status = "Billed to Customer"
    expense_claim.save(ignore_permissions=True)
    
    return si.name


@frappe.whitelist()
def update_settlement_status(expense_claim_name, status):
    """
    Update settlement status of Expense Claim
    
    Args:
        expense_claim_name: Name of the Expense Claim
        status: Settlement Status (Pending, Settled, Billed to Customer, Partially Settled)
    """
    expense_claim = frappe.get_doc("Expense Claim", expense_claim_name)
    expense_claim.settlement_status = status
    expense_claim.save(ignore_permissions=True)
    
    return expense_claim.name


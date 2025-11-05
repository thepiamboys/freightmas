# Copyright (c) 2025, Zvomaita Technologies (Pvt) Ltd
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import nowdate

class FreightLead(Document):
    def validate(self):
        if not self.date_created:
            self.date_created = nowdate()
    
    @frappe.whitelist()
    def convert_to_customer(self):
        """Convert Lead to Customer"""
        if frappe.db.exists("Customer", {"customer_name": self.lead_name}):
            frappe.msgprint(f"Customer {self.lead_name} already exists")
            return
        
        customer = frappe.get_doc({
            "doctype": "Customer",
            "customer_name": self.lead_name,
            "customer_type": "Company",
            "customer_group": frappe.db.get_single_value("Selling Settings", "customer_group"),
            "territory": "Indonesia"
        })
        
        if self.npwp:
            customer.tax_id = self.npwp
        
        customer.insert(ignore_permissions=True)
        frappe.msgprint(f"Lead converted to Customer: {customer.name}")
        self.is_converted = 1
        self.customer_reference = customer.name
        self.save(ignore_permissions=True)
        return customer.name

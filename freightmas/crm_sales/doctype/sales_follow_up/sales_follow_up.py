# Copyright (c) 2025, Zvomaita Technologies (Pvt) Ltd
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import nowdate, now_datetime

class SalesFollowUp(Document):
    def validate(self):
        if not self.date_created:
            self.date_created = nowdate()
        
        # Auto-update opportunity last follow up date
        if self.opportunity_reference and self.follow_up_date:
            opp = frappe.get_doc("Freight Opportunity", self.opportunity_reference)
            if opp:
                opp.last_follow_up_date = self.follow_up_date.date()
                opp.save(ignore_permissions=True)
        
        # Auto-update status to completed if outcome is set
        if self.outcome and self.status == "Open":
            self.status = "Completed"


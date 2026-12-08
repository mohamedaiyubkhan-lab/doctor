
import React from "react";
import { Search, UserCog } from "lucide-react";

function StaffManagement() {
  const staff = [
    ["STF001", "Dr. Kumar", "Lab Director", "9876543210", "Active"],
    ["STF002", "Priya S", "Lab Technician", "9876543211", "Active"],
    ["STF003", "Rahul M", "Pathologist", "9876543212", "Active"],
    ["STF004", "Meena R", "Receptionist", "9876543213", "Inactive"]
  ];

  return (
    <div className="module-page">
      <div className="page-title-row">
        <div>
          <h1>Staff Management</h1>
          <p>Manage laboratory staff and team information.</p>
        </div>
      </div>

      <div className="module-summary">
        <div><span>Total Staff</span><h2>32</h2></div>
        <div><span>Active Staff</span><h2>29</h2></div>
        <div><span>Inactive Staff</span><h2>03</h2></div>
      </div>

      <div className="module-card">
        <div className="module-toolbar">
          <h3><UserCog size={19} /> Laboratory Team</h3>
          <div className="module-search"><Search size={17} /><input placeholder="Search staff..." /></div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Staff ID</th><th>Name</th><th>Designation</th><th>Phone</th><th>Status</th></tr></thead>
            <tbody>
              {staff.map((person) => (
                <tr key={person[0]}>
                  <td><strong>{person[0]}</strong></td>
                  <td>{person[1]}</td>
                  <td>{person[2]}</td>
                  <td>{person[3]}</td>
                  <td>
                    <span className={`status-badge ${person[4].toLowerCase()}`}>
                      {person[4]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default StaffManagement;


import React from "react";
import { Clock3 } from "lucide-react";

function getRequests(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) return [value];
  return [];
}

function formatDate(dateValue) {
  if (!dateValue) return "Date unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function RecentActivity({ records = [] }) {
  const recentRecords = [...records]
    .sort((a, b) => {
      const dateA = new Date(
        a.createdAt || a.recordDate || 0
      ).getTime();

      const dateB = new Date(
        b.createdAt || b.recordDate || 0
      ).getTime();

      return dateB - dateA;
    })
    .slice(0, 5);

  return (
    <div className="activity-card">

      <div className="section-heading">
        <div>
          <h3>Recent Activities</h3>
          <p>Latest saved medical records</p>
        </div>

        <Clock3 size={20} />
      </div>

      <div className="activity-list">

        {recentRecords.length === 0 ? (
          <div className="activity-empty">
            <Clock3 size={30} />
            <strong>No recent activities</strong>
            <p>Saved medical records will appear here.</p>
          </div>
        ) : (
          recentRecords.map((record, index) => {
            const labRequests = getRequests(record.labRequests);
            const radiologyRequests = getRequests(
              record.radiologyRequests
            );

            return (
              <div
                className="activity-item"
                key={record.id || index}
              >
                <div className="activity-timeline">
                  <span></span>
                </div>

                <div className="activity-details">
                  <strong>Medical Record Saved</strong>

                  <p>
                    {record.patientName || "Unknown Patient"}
                  </p>

                  {record.diagnosis && (
                    <small>
                      Diagnosis: {record.diagnosis}
                    </small>
                  )}

                  {labRequests.length > 0 && (
                    <small>
                      Lab: {labRequests.join(", ")}
                    </small>
                  )}

                  {radiologyRequests.length > 0 && (
                    <small>
                      Radiology: {radiologyRequests.join(", ")}
                    </small>
                  )}
                </div>

                <div className="activity-meta">
                  <span className="status-badge recorded">
                    Saved
                  </span>

                  <small>
                    {formatDate(
                      record.createdAt || record.recordDate
                    )}
                  </small>
                </div>
              </div>
            );
          })
        )}

      </div>
    </div>
  );
}

export default RecentActivity;


import React, { useEffect, useMemo, useState } from "react";

import {
  Search,
  FlaskConical,
  Users,
  ClipboardList,
  Clock,
  CheckCircle,
  CalendarDays,
  UserRound,
  RotateCcw,
  Filter,
} from "lucide-react";

import "./TestManagement.css";

const REQUEST_KEY = "doctorMedicalRecords";
const STATUS_KEY = "labRequestStatuses";

const LAB_ALLOWED_TESTS = [
  "CBC",
  "Complete Blood Count (CBC)",
  "Blood Sugar",
  "Lipid Profile",
  "Thyroid Function Test",
  "Liver Function Test",
  "Kidney Function Test",
  "Urine Test",
  "Hemoglobin",
];

/* -------------------- STORAGE HELPERS -------------------- */

function getSavedRecords() {
  try {
    const saved = localStorage.getItem(REQUEST_KEY);
    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to load laboratory requests:", error);
    return [];
  }
}

function getSavedStatuses() {
  try {
    const saved = localStorage.getItem(STATUS_KEY);
    const parsed = saved ? JSON.parse(saved) : {};

    return parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    console.error("Unable to load laboratory statuses:", error);
    return {};
  }
}

/* -------------------- DATE HELPERS -------------------- */

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function toDateOnly(value) {
  if (!value) return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;

    return new Date(
      value.getFullYear(),
      value.getMonth(),
      value.getDate()
    );
  }

  const text = String(value).trim();

  if (!text) return null;

  // ISO date: YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    const [, year, month, day] = isoMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    return Number.isNaN(date.getTime()) ? null : date;
  }

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
  const localMatch = text.match(
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/
  );

  if (localMatch) {
    const [, day, month, year] = localMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    return Number.isNaN(date.getTime()) ? null : date;
  }

  const parsed = new Date(text);

  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
}

function formatDate(value) {
  const date = toDateOnly(value);

  if (!date) return "Not available";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isWithinDateRange(value, fromDate, toDate) {
  const date = toDateOnly(value);

  if (!date) return false;

  if (fromDate && date < fromDate) return false;
  if (toDate && date > toDate) return false;

  return true;
}

/* -------------------- LAB TEST HELPERS -------------------- */

function getLabTests(value) {
  let tests = [];

  if (Array.isArray(value)) {
    tests = value;
  } else if (typeof value === "string" && value.trim()) {
    tests = value.split(",");
  }

  return tests
    .map((item) => {
      if (typeof item === "string") {
        return item.trim();
      }

      if (item && typeof item === "object") {
        return String(
          item.testName ||
          item.name ||
          item.test ||
          ""
        ).trim();
      }

      return "";
    })
    .filter((test) => LAB_ALLOWED_TESTS.includes(test));
}

/* -------------------- RECORD HELPERS -------------------- */

function getRequestDate(record) {
  return (
    record.createdAt ||
    record.recordDate ||
    record.date ||
    record.appointmentDate ||
    record.createdDate ||
    record.visitDate ||
    null
  );
}

function getPatientName(record) {
  return (
    record.patientName ||
    record.patient_name ||
    record.name ||
    record.patientDetails?.name ||
    record.patientInfo?.name ||
    "Unknown Patient"
  );
}

function getPatientId(record) {
  return (
    record.patientId ||
    record.patientID ||
    record.patient_id ||
    record.patientDetails?.patientId ||
    record.patientInfo?.patientId ||
    "Not available"
  );
}

function getRequestStatus(statuses, requestId) {
  const status = statuses[requestId];

  return status === "Completed" ? "Completed" : "Pending";
}

/* -------------------- COMPONENT -------------------- */

function TestManagement() {
  const today = getLocalDateString();

  const [records, setRecords] = useState(getSavedRecords);
  const [statuses, setStatuses] = useState(getSavedStatuses);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Default date range is Today.
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);

  /* -------------------- REFRESH DATA -------------------- */

  useEffect(() => {
    const updateData = () => {
      setRecords(getSavedRecords());
      setStatuses(getSavedStatuses());
    };

    const events = [
      "storage",
      "doctor-data-updated",
      "hospital-data-updated",
      "lab-results-updated",
      "lab-request-status-updated",
      "focus",
    ];

    events.forEach((event) => {
      window.addEventListener(event, updateData);
    });

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, updateData);
      });
    };
  }, []);

  /* -------------------- DATE VALIDATION -------------------- */

  const invalidDateRange =
    Boolean(fromDate && toDate && fromDate > toDate);

  const startDate = fromDate ? toDateOnly(fromDate) : null;
  const endDate = toDate ? toDateOnly(toDate) : null;

  /* -------------------- CREATE LAB REQUESTS -------------------- */

  const requests = useMemo(() => {
    return records.flatMap((record, recordIndex) => {
      // Only read labRequests.
      // Radiology requests are intentionally excluded.
      const labTests = getLabTests(record.labRequests);

      return labTests.map((test, testIndex) => {
        const requestId =
          `${record.id ?? recordIndex}-${testIndex}-${test}`;

        return {
          requestId,

          patientName: getPatientName(record),
          patientId: getPatientId(record),

          doctorName:
            record.doctorName ||
            record.doctor ||
            record.physicianName ||
            "Not available",

          diagnosis:
            record.diagnosis ||
            "Not available",

          testName: test,

          requestDate: getRequestDate(record),

          status: getRequestStatus(statuses, requestId),
        };
      });
    });
  }, [records, statuses]);

  /* -------------------- DATE FILTER -------------------- */

  const dateFilteredRequests = useMemo(() => {
    if (invalidDateRange) return [];

    return requests.filter((request) =>
      isWithinDateRange(
        request.requestDate,
        startDate,
        endDate
      )
    );
  }, [requests, startDate, endDate, invalidDateRange]);

  /* -------------------- SEARCH AND STATUS FILTER -------------------- */

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return dateFilteredRequests.filter((request) => {
      const matchesSearch =
        !query ||
        [
          request.patientName,
          request.patientId,
          request.doctorName,
          request.testName,
          request.diagnosis,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query);

      const matchesStatus =
        statusFilter === "All" ||
        request.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [dateFilteredRequests, search, statusFilter]);

  /* -------------------- STATISTICS -------------------- */

  const totalRequests = dateFilteredRequests.length;

  const pendingCount = dateFilteredRequests.filter(
    (request) => request.status === "Pending"
  ).length;

  const completedCount = dateFilteredRequests.filter(
    (request) => request.status === "Completed"
  ).length;

  const patientCount = new Set(
    dateFilteredRequests
      .map((request) => {
        const patientId = String(request.patientId || "")
          .trim()
          .toLowerCase();

        if (patientId && patientId !== "not available") {
          return `id:${patientId}`;
        }

        return `name:${String(request.patientName || "")
          .trim()
          .toLowerCase()}`;
      })
      .filter((value) => value !== "name:")
  ).size;

  /* -------------------- UPDATE STATUS -------------------- */

  const updateStatus = (requestId, newStatus) => {
    if (!["Pending", "Completed"].includes(newStatus)) {
      return;
    }

    try {
      // Read the latest saved statuses to avoid overwriting
      // changes made elsewhere in the same browser.
      const latestStatuses = getSavedStatuses();

      const updatedStatuses = {
        ...latestStatuses,
        [requestId]: newStatus,
      };

      localStorage.setItem(
        STATUS_KEY,
        JSON.stringify(updatedStatuses)
      );

      setStatuses(updatedStatuses);

      window.dispatchEvent(
        new Event("lab-request-status-updated")
      );

      window.dispatchEvent(
        new Event("hospital-data-updated")
      );
    } catch (error) {
      console.error("Unable to update laboratory status:", error);

      window.alert(
        "Unable to save laboratory test status. Please try again."
      );
    }
  };

  /* -------------------- RESET TO TODAY -------------------- */

  const resetToToday = () => {
    const currentDate = getLocalDateString();

    setFromDate(currentDate);
    setToDate(currentDate);
    setSearch("");
    setStatusFilter("All");
  };

  /* -------------------- UI -------------------- */

  return (
    <div className="lab-request-page">

      {/* HEADER */}
      <div className="lab-request-heading">
        <div>
          <h1>Test Management</h1>
          <p>
            View doctor laboratory requests and update test status.
          </p>
        </div>
      </div>

      {/* DATE FILTER */}
      <div className="test-date-filter-card">

        <div className="test-date-filter-title">
          <div className="test-date-filter-icon">
            <Filter size={19} />
          </div>

          <div>
            <h3>Date Filter</h3>
            <p>
              Filter laboratory requests by request date.
            </p>
          </div>
        </div>

        <div className="test-date-filter-controls">

          <div className="test-date-input">
            <label htmlFor="testFromDate">From Date</label>

            <input
              id="testFromDate"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </div>

          <div className="test-date-input">
            <label htmlFor="testToDate">To Date</label>

            <input
              id="testToDate"
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) =>
                setToDate(event.target.value)
              }
            />
          </div>

          <button
            type="button"
            className="test-date-reset"
            onClick={resetToToday}
          >
            <RotateCcw size={16} />
            Today
          </button>

        </div>

        {invalidDateRange && (
          <p className="test-date-error">
            Please select a valid date range. From Date
            cannot be later than To Date.
          </p>
        )}

        <div className="test-date-info">
          <CalendarDays size={15} />

          <span>
            {fromDate && toDate
              ? `Showing requests from ${fromDate} to ${toDate}`
              : fromDate
                ? `Showing requests from ${fromDate} onwards`
                : toDate
                  ? `Showing requests up to ${toDate}`
                  : "Showing all laboratory requests"}
          </span>
        </div>

      </div>

      {/* STATISTICS */}
      <div className="lab-request-stats">

        <div className="lab-request-stat">
          <div className="lab-stat-icon purple">
            <ClipboardList size={23} />
          </div>

          <div>
            <span>Total Requests</span>
            <h2>{totalRequests}</h2>
          </div>
        </div>

        <div className="lab-request-stat">
          <div className="lab-stat-icon orange">
            <Clock size={23} />
          </div>

          <div>
            <span>Pending</span>
            <h2>{pendingCount}</h2>
          </div>
        </div>

        <div className="lab-request-stat">
          <div className="lab-stat-icon green">
            <CheckCircle size={23} />
          </div>

          <div>
            <span>Completed</span>
            <h2>{completedCount}</h2>
          </div>
        </div>

        <div className="lab-request-stat">
          <div className="lab-stat-icon blue">
            <Users size={23} />
          </div>

          <div>
            <span>Patients</span>
            <h2>{patientCount}</h2>
          </div>
        </div>

      </div>

      {/* REQUEST TABLE */}
      <div className="lab-request-card">

        <div className="lab-request-toolbar">

          <div>
            <h2>Patient Laboratory Requests</h2>
            <p>
              Laboratory tests received from the Doctor Dashboard.
            </p>
          </div>

          <div className="lab-request-filters">

            {/* SEARCH */}
            <div className="lab-request-search">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search patient or test..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>

            {/* STATUS FILTER */}
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="All">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
            </select>

          </div>

        </div>

        <div className="test-result-info">
          Showing <strong>{filteredRequests.length}</strong> of{" "}
          <strong>{dateFilteredRequests.length}</strong> requests
          {search && " matching your search"}
        </div>

        {/* TABLE */}
        <div className="lab-request-table-scroll">

          <table className="lab-request-table">

            <thead>
              <tr>
                <th>Patient Details</th>
                <th>Requested Test</th>
                <th>Doctor</th>
                <th>Diagnosis</th>
                <th>Request Date</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {filteredRequests.length > 0 ? (
                filteredRequests.map((request) => (
                  <tr key={request.requestId}>

                    <td>
                      <div className="lab-patient-info">

                        <div className="lab-patient-avatar">
                          <UserRound size={19} />
                        </div>

                        <div>
                          <strong>{request.patientName}</strong>
                          <small>ID: {request.patientId}</small>
                        </div>

                      </div>
                    </td>

                    <td>
                      <div className="lab-test-info">
                        <FlaskConical size={17} />
                        <strong>{request.testName}</strong>
                      </div>
                    </td>

                    <td>{request.doctorName}</td>

                    <td>{request.diagnosis}</td>

                    <td>
                      <span className="lab-date">
                        <CalendarDays size={14} />
                        {formatDate(request.requestDate)}
                      </span>
                    </td>

                    <td>
                      <select
                        className={`lab-status-select ${request.status === "Completed"
                            ? "completed"
                            : "pending"
                          }`}
                        value={request.status}
                        onChange={(event) =>
                          updateStatus(
                            request.requestId,
                            event.target.value
                          )
                        }
                      >
                        <option value="Pending">Pending</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>

                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="lab-request-empty">

                    <FlaskConical size={35} />

                    <strong>
                      {invalidDateRange
                        ? "Invalid date range"
                        : "No laboratory requests found"}
                    </strong>

                    <p>
                      {invalidDateRange
                        ? "Please correct the selected date range."
                        : search || statusFilter !== "All"
                          ? "No requests match the selected date, search, and status filters."
                          : "Laboratory requests sent by doctors will appear here."}
                    </p>

                  </td>
                </tr>
              )}
            </tbody>

          </table>

        </div>
      </div>

    </div>
  );
}

export default TestManagement;

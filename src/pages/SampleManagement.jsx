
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
  TestTube,
  RotateCcw,
  Filter,
} from "lucide-react";

import "./SampleManagement.css";

const REQUEST_KEY = "doctorMedicalRecords";
const SAMPLE_STATUS_KEY = "labSampleStatuses";

/* -------------------- STORAGE HELPERS -------------------- */

function getSavedRecords() {
  try {
    const saved = localStorage.getItem(REQUEST_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Error loading doctor records:", error);
    return [];
  }
}

function getSavedStatuses() {
  try {
    const saved = localStorage.getItem(SAMPLE_STATUS_KEY);
    const parsed = saved ? JSON.parse(saved) : {};

    return parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    console.error("Error loading sample statuses:", error);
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

  // YYYY-MM-DD or ISO date/time.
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

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY.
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
    .filter(Boolean);
}

function getSampleType(testName) {
  const test = String(testName).toLowerCase();

  if (test.includes("urine") || test.includes("urinalysis")) {
    return "Urine";
  }

  if (
    test.includes("stool") ||
    test.includes("faecal") ||
    test.includes("fecal")
  ) {
    return "Stool";
  }

  if (test.includes("sputum")) {
    return "Sputum";
  }

  if (test.includes("swab") || test.includes("culture")) {
    return "Swab / Other";
  }

  return "Blood";
}

/* -------------------- SAMPLE DATE -------------------- */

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

/* -------------------- PATIENT HELPERS -------------------- */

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

/* -------------------- COMPONENT -------------------- */

function SampleManagement() {
  const today = getLocalDateString();

  const [records, setRecords] = useState(getSavedRecords);
  const [statuses, setStatuses] = useState(getSavedStatuses);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Default date range: Today.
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
      "sample-status-updated",
      "hospital-data-updated",
      "lab-results-updated",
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

  /* -------------------- VALIDATE DATE RANGE -------------------- */

  const invalidDateRange =
    Boolean(fromDate && toDate && fromDate > toDate);

  const startDate = fromDate ? toDateOnly(fromDate) : null;
  const endDate = toDate ? toDateOnly(toDate) : null;

  /* -------------------- CREATE SAMPLE REQUESTS -------------------- */

  const samples = useMemo(() => {
    return records.flatMap((record, recordIndex) => {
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

          diagnosis: record.diagnosis || "Not available",

          testName: test,
          sampleType: getSampleType(test),

          requestDate: getRequestDate(record),

          status:
            statuses[requestId] === "Collected"
              ? "Collected"
              : "Pending",
        };
      });
    });
  }, [records, statuses]);

  /* -------------------- DATE FILTER -------------------- */

  const dateFilteredSamples = useMemo(() => {
    if (invalidDateRange) return [];

    return samples.filter((sample) =>
      isWithinDateRange(
        sample.requestDate,
        startDate,
        endDate
      )
    );
  }, [samples, startDate, endDate, invalidDateRange]);

  /* -------------------- SEARCH AND STATUS FILTER -------------------- */

  const filteredSamples = useMemo(() => {
    const query = search.trim().toLowerCase();

    return dateFilteredSamples.filter((sample) => {
      const matchesSearch =
        !query ||
        [
          sample.patientName,
          sample.patientId,
          sample.doctorName,
          sample.testName,
          sample.sampleType,
          sample.diagnosis,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query);

      const matchesStatus =
        statusFilter === "All" ||
        sample.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [dateFilteredSamples, search, statusFilter]);

  /* -------------------- STATISTICS -------------------- */

  const totalSamples = dateFilteredSamples.length;

  const pendingCount = dateFilteredSamples.filter(
    (sample) => sample.status === "Pending"
  ).length;

  const collectedCount = dateFilteredSamples.filter(
    (sample) => sample.status === "Collected"
  ).length;

  const patientCount = new Set(
    dateFilteredSamples
      .map((sample) => {
        const id = String(sample.patientId || "")
          .trim()
          .toLowerCase();

        if (id && id !== "not available") {
          return `id:${id}`;
        }

        return `name:${String(sample.patientName || "")
          .trim()
          .toLowerCase()}`;
      })
      .filter((value) => value !== "name:")
  ).size;

  /* -------------------- UPDATE SAMPLE STATUS -------------------- */

  const updateSampleStatus = (requestId, newStatus) => {
    if (!["Pending", "Collected"].includes(newStatus)) {
      return;
    }

    const updatedStatuses = {
      ...getSavedStatuses(),
      [requestId]: newStatus,
    };

    try {
      localStorage.setItem(
        SAMPLE_STATUS_KEY,
        JSON.stringify(updatedStatuses)
      );

      setStatuses(updatedStatuses);

      window.dispatchEvent(
        new Event("sample-status-updated")
      );

      window.dispatchEvent(
        new Event("hospital-data-updated")
      );
    } catch (error) {
      console.error("Unable to save sample status:", error);
      window.alert(
        "Unable to save sample status. Please try again."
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
    <div className="sample-page">

      {/* HEADER */}
      <div className="sample-heading">
        <div>
          <h1>Sample Management</h1>
          <p>
            View patient details and manage laboratory sample collection.
          </p>
        </div>
      </div>

      {/* DATE FILTER */}
      <div className="sample-date-filter-card">
        <div className="sample-date-filter-title">
          <div className="sample-date-filter-icon">
            <Filter size={19} />
          </div>

          <div>
            <h3>Date Filter</h3>
            <p>
              Filter sample requests by request date.
            </p>
          </div>
        </div>

        <div className="sample-date-filter-controls">
          <div className="sample-date-input">
            <label htmlFor="sampleFromDate">
              From Date
            </label>

            <input
              id="sampleFromDate"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </div>

          <div className="sample-date-input">
            <label htmlFor="sampleToDate">
              To Date
            </label>

            <input
              id="sampleToDate"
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
            className="sample-date-reset"
            onClick={resetToToday}
          >
            <RotateCcw size={16} />
            Today
          </button>
        </div>

        {invalidDateRange && (
          <p className="sample-date-error">
            Please select a valid date range. From Date
            cannot be later than To Date.
          </p>
        )}

        <div className="sample-date-info">
          <CalendarDays size={15} />
          <span>
            {fromDate && toDate
              ? `Showing samples from ${fromDate} to ${toDate}`
              : fromDate
                ? `Showing samples from ${fromDate} onwards`
                : toDate
                  ? `Showing samples up to ${toDate}`
                  : "Showing all sample requests"}
          </span>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="sample-stats">

        <div className="sample-stat-card">
          <div className="sample-stat-icon purple">
            <ClipboardList size={23} />
          </div>

          <div>
            <span>Total Samples</span>
            <h2>{totalSamples}</h2>
          </div>
        </div>

        <div className="sample-stat-card">
          <div className="sample-stat-icon orange">
            <Clock size={23} />
          </div>

          <div>
            <span>Pending Collection</span>
            <h2>{pendingCount}</h2>
          </div>
        </div>

        <div className="sample-stat-card">
          <div className="sample-stat-icon green">
            <CheckCircle size={23} />
          </div>

          <div>
            <span>Collected</span>
            <h2>{collectedCount}</h2>
          </div>
        </div>

        <div className="sample-stat-card">
          <div className="sample-stat-icon blue">
            <Users size={23} />
          </div>

          <div>
            <span>Patients</span>
            <h2>{patientCount}</h2>
          </div>
        </div>

      </div>

      {/* SAMPLE TABLE */}
      <div className="sample-card">

        <div className="sample-toolbar">
          <div>
            <h2>Patient Sample Details</h2>
            <p>
              Laboratory requests received from the Doctor Dashboard.
            </p>
          </div>

          <div className="sample-filters">

            {/* SEARCH */}
            <div className="sample-search">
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
              <option value="Collected">Collected</option>
            </select>

          </div>
        </div>

        {/* FILTER SUMMARY */}
        <div className="sample-result-info">
          Showing <strong>{filteredSamples.length}</strong> of{" "}
          <strong>{dateFilteredSamples.length}</strong> samples
          {search && " matching your search"}
        </div>

        {/* TABLE */}
        <div className="sample-table-scroll">

          <table className="sample-table">

            <thead>
              <tr>
                <th>Patient Details</th>
                <th>Requested Test</th>
                <th>Sample Type</th>
                <th>Doctor</th>
                <th>Diagnosis</th>
                <th>Request Date</th>
                <th>Sample Status</th>
              </tr>
            </thead>

            <tbody>
              {filteredSamples.length > 0 ? (
                filteredSamples.map((sample) => (
                  <tr key={sample.requestId}>

                    <td>
                      <div className="sample-patient-info">
                        <div className="sample-avatar">
                          <UserRound size={19} />
                        </div>

                        <div>
                          <strong>{sample.patientName}</strong>
                          <small>ID: {sample.patientId}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="sample-test-info">
                        <FlaskConical size={17} />
                        <strong>{sample.testName}</strong>
                      </div>
                    </td>

                    <td>
                      <span className="sample-type">
                        <TestTube size={15} />
                        {sample.sampleType}
                      </span>
                    </td>

                    <td>{sample.doctorName}</td>

                    <td>{sample.diagnosis}</td>

                    <td>
                      <span className="sample-date">
                        <CalendarDays size={14} />
                        {formatDate(sample.requestDate)}
                      </span>
                    </td>

                    <td>
                      <select
                        className={`sample-status-select ${sample.status === "Collected"
                            ? "collected"
                            : "pending"
                          }`}
                        value={sample.status}
                        onChange={(event) =>
                          updateSampleStatus(
                            sample.requestId,
                            event.target.value
                          )
                        }
                      >
                        <option value="Pending">Pending</option>
                        <option value="Collected">Collected</option>
                      </select>
                    </td>

                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="sample-empty">
                    <TestTube size={36} />

                    <strong>
                      {invalidDateRange
                        ? "Invalid date range"
                        : "No sample requests found"}
                    </strong>

                    <p>
                      {invalidDateRange
                        ? "Please correct the selected dates."
                        : search || statusFilter !== "All"
                          ? "No samples match the selected date, search, and status filters."
                          : "Lab requests sent by doctors will appear here."}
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

export default SampleManagement;

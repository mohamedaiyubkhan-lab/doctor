
import React, { useEffect, useMemo, useState } from "react";

import {
  FileBarChart,
  Search,
  Eye,
  Printer,
  X,
  ClipboardList,
  CalendarDays,
  RotateCcw,
} from "lucide-react";

import "../styles/TestResults.css";

const RESULT_KEY = "labTestResults";
const REQUEST_KEY = "doctorMedicalRecords";

/* =========================================
   LOCAL STORAGE
========================================= */

const readStorage = (key, fallback) => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch (error) {
    console.error(`Error reading ${key}:`, error);
    return fallback;
  }
};

/* =========================================
   DATE HELPERS
========================================= */

const getTodayString = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Parse dates using local calendar values.
const toDateOnly = (value) => {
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

  // YYYY-MM-DD or ISO datetime.
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY.
  const localMatch = text.match(
    /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/
  );

  if (localMatch) {
    const day = Number(localMatch[1]);
    const month = Number(localMatch[2]);
    const year = Number(localMatch[3]);

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const parsed = new Date(text);

  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
};

const formatDate = (value) => {
  if (!value) return "N/A";

  const parsed = toDateOnly(value);

  return parsed
    ? parsed.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : String(value);
};

const isWithinDateRange = (value, startDate, endDate) => {
  const reportDate = toDateOnly(value);

  if (!reportDate) return false;

  if (startDate && reportDate < startDate) return false;
  if (endDate && reportDate > endDate) return false;

  return true;
};

/* =========================================
   PATIENT / DOCTOR HELPERS
========================================= */

const getDoctorName = (record) => {
  if (!record) return "N/A";

  const doctorDetails =
    record.doctorDetails ||
    record.doctorInfo ||
    (typeof record.assignedDoctor === "object"
      ? record.assignedDoctor
      : {});

  const doctorValue =
    record.doctorName ||
    record.doctor ||
    record.physicianName ||
    record.assignedDoctorName ||
    record.consultantName ||
    (typeof record.assignedDoctor === "string"
      ? record.assignedDoctor
      : "") ||
    doctorDetails.name ||
    doctorDetails.doctorName ||
    "";

  if (typeof doctorValue === "object" && doctorValue !== null) {
    return (
      doctorValue.name ||
      doctorValue.doctorName ||
      doctorValue.fullName ||
      "N/A"
    );
  }

  return String(doctorValue).trim() || "N/A";
};

const getPatientName = (record) => {
  const patientDetails =
    record?.patientDetails ||
    record?.patientInfo ||
    record?.personalDetails ||
    {};

  const patientValue =
    record?.patientName ||
    record?.name ||
    record?.patient ||
    patientDetails.name ||
    patientDetails.patientName ||
    "";

  if (typeof patientValue === "object" && patientValue !== null) {
    return (
      patientValue.name ||
      patientValue.patientName ||
      "Unknown Patient"
    );
  }

  return String(patientValue).trim() || "Unknown Patient";
};

const createRequestId = (
  record,
  recordIndex,
  testIndex,
  testName
) => {
  return `${record.id ?? recordIndex}-${testIndex}-${testName}`;
};

const getLabRequests = (record) => {
  let requests = record?.labRequests || [];

  if (typeof requests === "string") {
    requests = requests
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return Array.isArray(requests) ? requests : [];
};

// const getRadiologistName = (report) => {
// if (!report) return "Not assigned";

// const value =
//   report.radiologistName ||
//   report.radiologist ||
//   report.radiologistDetails?.name ||
//   report.radiologistDetails?.radiologistName ||
//   report.radiologistInfo?.name ||
//   report.radiologistInfo?.radiologistName ||
//   "";

// if (typeof value === "object" && value !== null) {
//   return (
//     value.name ||
//     value.radiologistName ||
//     value.fullName ||
//     "Not assigned"
//   );
// }

// return String(value).trim() || "Not assigned";
// };

/* =========================================
   MAIN COMPONENT
========================================= */

function LabReports() {
  const [savedResults, setSavedResults] = useState(() =>
    readStorage(RESULT_KEY, {})
  );

  const [medicalRecords, setMedicalRecords] = useState(() =>
    readStorage(REQUEST_KEY, [])
  );

  const [search, setSearch] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);

  // Both dates default to today.
  const [fromDate, setFromDate] = useState(getTodayString);
  const [toDate, setToDate] = useState(getTodayString);

  /* =========================================
     REFRESH LOCAL STORAGE
  ========================================= */

  const refreshReports = () => {
    const updatedResults = readStorage(RESULT_KEY, {});
    const updatedRecords = readStorage(REQUEST_KEY, []);

    setSavedResults(updatedResults);
    setMedicalRecords(
      Array.isArray(updatedRecords) ? updatedRecords : []
    );

    setSelectedReport((previous) => {
      if (!previous) return null;

      const updatedReport =
        updatedResults?.[previous.requestId];

      if (!updatedReport) return null;

      return {
        ...previous,
        ...updatedReport,
        // radiologistName: getRadiologistName(updatedReport),
        requestId: previous.requestId,
      };
    });
  };

  useEffect(() => {
    refreshReports();

    const events = [
      "storage",
      "lab-results-updated",
      "doctor-data-updated",
      "appointments-updated",
      "patients-updated",
      "hospital-data-updated",
      "focus",
    ];

    events.forEach((eventName) => {
      window.addEventListener(eventName, refreshReports);
    });

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, refreshReports);
      });
    };
  }, []);

  /* =========================================
     DATE RANGE
  ========================================= */

  const dateRange = useMemo(
    () => ({
      start: fromDate ? toDateOnly(fromDate) : null,
      end: toDate ? toDateOnly(toDate) : null,
    }),
    [fromDate, toDate]
  );

  const invalidDateRange = Boolean(
    fromDate &&
    toDate &&
    fromDate > toDate
  );

  /* =========================================
     DOCTOR LOOKUP
  ========================================= */

  const doctorLookup = useMemo(() => {
    const lookup = {};

    if (!Array.isArray(medicalRecords)) {
      return lookup;
    }

    medicalRecords.forEach((record, recordIndex) => {
      const labRequests = getLabRequests(record);

      labRequests.forEach((request, testIndex) => {
        const testName =
          typeof request === "string"
            ? request
            : request?.testName ||
            request?.name ||
            request?.test ||
            "Laboratory Test";

        const requestId = createRequestId(
          record,
          recordIndex,
          testIndex,
          testName
        );

        const patientDetails =
          record.patientDetails ||
          record.patientInfo ||
          record.personalDetails ||
          {};

        lookup[requestId] = {
          doctorName: getDoctorName(record),
          patientName: getPatientName(record),
          patientId:
            record.patientId ||
            record.patientID ||
            patientDetails.patientId ||
            patientDetails.patientID ||
            patientDetails.id ||
            "N/A",
          testName,
        };
      });
    });

    return lookup;
  }, [medicalRecords]);

  /* =========================================
     BUILD REPORT LIST
  ========================================= */

  const reports = useMemo(() => {
    if (
      !savedResults ||
      typeof savedResults !== "object" ||
      Array.isArray(savedResults)
    ) {
      return [];
    }

    return Object.entries(savedResults)
      .filter(
        ([, report]) =>
          report &&
          typeof report === "object" &&
          !Array.isArray(report)
      )
      .map(([requestId, report]) => {
        const originalRequest =
          doctorLookup[requestId] || {};

        const reportDate =
          report.reportDate ||
          report.updatedAt ||
          report.createdAt ||
          report.date ||
          "";

        return {
          ...report,

          requestId,

          reportId: `RPT-${String(requestId).replace(
            /[^a-zA-Z0-9]/g,
            "-"
          )}`,

          patientName:
            report.patientName ||
            originalRequest.patientName ||
            "Unknown Patient",

          patientId:
            report.patientId ||
            originalRequest.patientId ||
            "N/A",

          doctorName:
            report.doctorName &&
              report.doctorName !== "N/A"
              ? report.doctorName
              : originalRequest.doctorName || "N/A",

          testName:
            report.testName ||
            originalRequest.testName ||
            "Laboratory Test",

          // radiologistName: getRadiologistName(report),

          bloodGroup: report.bloodGroup || "",

          reportDate,
        };
      })
      .filter(
        (report) =>
          report.resultValue !== undefined &&
          report.resultValue !== null &&
          String(report.resultValue).trim() !== ""
      )
      .sort((a, b) => {
        const dateA = toDateOnly(a.reportDate)?.getTime() || 0;
        const dateB = toDateOnly(b.reportDate)?.getTime() || 0;

        return dateB - dateA;
      });
  }, [savedResults, doctorLookup]);

  /* =========================================
     FILTER REPORTS BY DATE
  ========================================= */

  const dateFilteredReports = useMemo(() => {
    if (invalidDateRange) return [];

    return reports.filter((report) =>
      isWithinDateRange(
        report.reportDate,
        dateRange.start,
        dateRange.end
      )
    );
  }, [reports, dateRange, invalidDateRange]);

  /* =========================================
     SEARCH REPORTS
  ========================================= */

  const filteredReports = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) return dateFilteredReports;

    return dateFilteredReports.filter((report) => (
      String(report.patientName || "")
        .toLowerCase()
        .includes(searchText) ||

      String(report.patientId || "")
        .toLowerCase()
        .includes(searchText) ||

      String(report.doctorName || "")
        .toLowerCase()
        .includes(searchText) ||

      // String(report.radiologistName || "")
      //   .toLowerCase()
      //   .includes(searchText) ||

      String(report.testName || "")
        .toLowerCase()
        .includes(searchText) ||

      String(report.interpretation || "")
        .toLowerCase()
        .includes(searchText) ||

      String(report.bloodGroup || "")
        .toLowerCase()
        .includes(searchText) ||

      String(report.reportId || "")
        .toLowerCase()
        .includes(searchText)
    ));
  }, [dateFilteredReports, search]);

  /* =========================================
     SUMMARY - DATE FILTERED
  ========================================= */

  const totalReports = dateFilteredReports.length;

  const normalReports = dateFilteredReports.filter(
    (report) =>
      String(report.interpretation || "").trim().toLowerCase() ===
      "normal"
  ).length;

  const abnormalReports = dateFilteredReports.filter(
    (report) => {
      const interpretation = String(
        report.interpretation || ""
      ).trim().toLowerCase();

      return (
        interpretation === "abnormal" ||
        interpretation === "critical"
      );
    }
  ).length;

  /* =========================================
     RESET DATE FILTER - TODAY
  ========================================= */

  const resetDateFilter = () => {
    const today = getTodayString();

    setFromDate(today);
    setToDate(today);
  };

  /* =========================================
     REPORT ACTIONS
  ========================================= */

  const handleViewReport = (report) => {
    setSelectedReport(report);
  };

  const handlePrint = (report) => {
    setSelectedReport(report);

    setTimeout(() => {
      window.print();
    }, 300);
  };

  const closeReport = () => {
    setSelectedReport(null);
  };

  /* =========================================
     PRINT SELECTED REPORT
  ========================================= */

  const handlePrintSelected = () => {
    window.print();
  };

  /* =========================================
     DATE FILTER LABEL
  ========================================= */

  const dateFilterLabel =
    fromDate && toDate
      ? fromDate === toDate
        ? `Date: ${formatDate(fromDate)}`
        : `${formatDate(fromDate)} - ${formatDate(toDate)}`
      : fromDate
        ? `From ${formatDate(fromDate)}`
        : toDate
          ? `Until ${formatDate(toDate)}`
          : "All Dates";

  return (
    <div className="module-page lab-reports-page">

      {/* PAGE HEADER */}
      <div className="page-title-row">
        <div>
          <h1>Laboratory Reports</h1>
          <p>
            View and manage patient laboratory reports generated
            from Test Results.
          </p>
        </div>

        <div className="lab-report-page-date">
          <CalendarDays size={17} />

          {new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>

      {/* DATE FILTER CARD */}
      <div className="lab-report-filter-card">

        <div className="lab-report-filter-heading">
          <div className="lab-report-filter-icon">
            <CalendarDays size={20} />
          </div>

          <div>
            <h3>Filter Laboratory Reports</h3>
            <p>
              Select From Date and To Date to view matching reports.
            </p>
          </div>
        </div>

        <div className="lab-report-filter-controls">

          <div className="lab-report-filter-field">
            <label htmlFor="reportStartDate">
              From Date
            </label>

            <input
              id="reportStartDate"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </div>

          <div className="lab-report-filter-field">
            <label htmlFor="reportEndDate">
              To Date
            </label>

            <input
              id="reportEndDate"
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
            className="lab-report-reset-btn"
            onClick={resetDateFilter}
          >
            <RotateCcw size={16} />
            Today
          </button>

        </div>

        {invalidDateRange && (
          <div className="lab-report-date-error">
            Please select a valid date range. From Date cannot
            be later than To Date.
          </div>
        )}

        <div className="lab-report-filter-info">
          <CalendarDays size={15} />

          <span>
            Active filter: {dateFilterLabel}
          </span>

          <strong>
            {totalReports} report(s)
          </strong>
        </div>

      </div>

      {/* SUMMARY CARDS */}
      <div className="module-summary lab-report-summary">

        <div className="lab-summary-total">
          <div className="lab-summary-icon">
            <FileBarChart size={22} />
          </div>

          <div>
            <span>Total Reports</span>
            <h2>{totalReports}</h2>
          </div>
        </div>

        <div className="lab-summary-normal">
          <div className="lab-summary-icon">
            <ClipboardList size={22} />
          </div>

          <div>
            <span>Normal Reports</span>
            <h2>{normalReports}</h2>
          </div>
        </div>

        <div className="lab-summary-abnormal">
          <div className="lab-summary-icon">
            <FileBarChart size={22} />
          </div>

          <div>
            <span>Abnormal / Critical</span>
            <h2>{abnormalReports}</h2>
          </div>
        </div>

      </div>

      {/* REPORT TABLE */}
      <div className="module-card lab-report-table-card">

        <div className="module-toolbar lab-report-toolbar">
          <div>
            <h3>
              <FileBarChart size={19} />
              Patient Laboratory Reports
            </h3>

            <p>
              Showing {filteredReports.length} of{" "}
              {totalReports} reports
            </p>
          </div>

          <div className="module-search lab-report-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search patient, doctor, radiologist, ID or test..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table lab-report-data-table">

            <thead>
              <tr>
                <th>Patient Name</th>
                <th>Patient ID</th>
                <th>Doctor Name</th>
                {/* <th>Radiologist Name</th> */}
                <th>Blood Group</th>
                <th>Test Name</th>
                <th>Test Result</th>
                <th>Interpretation</th>
                <th>Report Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredReports.length > 0 ? (
                filteredReports.map((report) => (
                  <tr key={report.requestId}>

                    <td>
                      <strong>{report.patientName}</strong>
                    </td>

                    <td>{report.patientId}</td>

                    <td>
                      <strong>{report.doctorName}</strong>
                    </td>

                    {/* <td>
                      <strong>{report.radiologistName}</strong>
                    </td> */}

                    <td>
                      <strong>
                        {report.bloodGroup || "N/A"}
                      </strong>
                    </td>

                    <td>{report.testName}</td>

                    <td>
                      <strong>
                        {report.resultValue}{" "}
                        {report.unit || ""}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`status-badge ${String(
                          report.interpretation || ""
                        ).toLowerCase() === "normal"
                          ? "completed"
                          : "pending"
                          }`}
                      >
                        {report.interpretation ||
                          "Not specified"}
                      </span>
                    </td>

                    <td>{formatDate(report.reportDate)}</td>

                    <td>
                      <div className="lab-report-actions">

                        <button
                          type="button"
                          className="small-action"
                          onClick={() =>
                            handleViewReport(report)
                          }
                        >
                          <Eye size={15} />
                          View
                        </button>

                        <button
                          type="button"
                          className="small-action"
                          onClick={() =>
                            handlePrint(report)
                          }
                        >
                          <Printer size={15} />
                          Print
                        </button>

                      </div>
                    </td>

                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="10"
                    className="lab-report-empty-cell"
                  >
                    <ClipboardList size={35} />

                    <h3>
                      {invalidDateRange
                        ? "Invalid Date Range"
                        : search
                          ? "No Matching Reports Found"
                          : "No Laboratory Reports Found"}
                    </h3>

                    <p>
                      {invalidDateRange
                        ? "Please correct your selected dates."
                        : search
                          ? "Try another search term or change the date filter."
                          : fromDate || toDate
                            ? "No laboratory reports are available for the selected date range."
                            : "Add and save a test result in the Test Results page. It will appear here automatically."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>

        <div className="lab-report-table-footer">
          <span>
            Displaying {filteredReports.length} report(s)
          </span>

          <span>
            Data source: {RESULT_KEY}
          </span>
        </div>

      </div>

      {/* REPORT DETAILS MODAL */}
      {selectedReport && (
        <div className="result-modal-overlay">

          <div className="result-modal lab-report-modal">

            <div className="result-modal-header no-print">
              <div>
                <h2>Laboratory Report</h2>
                <p>
                  Patient laboratory test result details
                </p>
              </div>

              <button
                type="button"
                className="result-close-btn"
                onClick={closeReport}
              >
                <X size={21} />
              </button>
            </div>

            {/* PRINTABLE REPORT */}
            <div className="lab-report-document">

              <div className="lab-report-heading">
                <h2>LABORATORY REPORT</h2>
                <p>Patient Diagnostic Test Report</p>
              </div>

              {/* PATIENT INFORMATION */}
              <h3>Patient Information</h3>

              <div className="lab-report-details">

                <div>
                  <span>Patient Name</span>
                  <strong>
                    {selectedReport.patientName}
                  </strong>
                </div>

                <div>
                  <span>Patient ID</span>
                  <strong>
                    {selectedReport.patientId}
                  </strong>
                </div>

                <div>
                  <span>Doctor Name</span>
                  <strong>
                    {selectedReport.doctorName}
                  </strong>
                </div>

                {/* <div>
                  <span>Radiologist Name</span>
                  <strong>
                    {getRadiologistName(selectedReport)}
                  </strong>
                </div> */}

                <div>
                  <span>Blood Group</span>
                  <strong>
                    {selectedReport.bloodGroup || "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Report Date</span>
                  <strong>
                    {formatDate(selectedReport.reportDate)}
                  </strong>
                </div>

              </div>

              {/* TEST INFORMATION */}
              <h3>Test Information</h3>

              <div className="lab-report-details">

                <div>
                  <span>Test Name</span>
                  <strong>
                    {selectedReport.testName}
                  </strong>
                </div>

                <div>
                  <span>Test Result</span>
                  <strong>
                    {selectedReport.resultValue}{" "}
                    {selectedReport.unit || ""}
                  </strong>
                </div>

                <div>
                  <span>Reference Range</span>
                  <strong>
                    {selectedReport.referenceRange || "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Interpretation</span>
                  <strong>
                    {selectedReport.interpretation || "N/A"}
                  </strong>
                </div>

              </div>

              {/* REMARKS */}
              <div className="lab-report-remarks">
                <h3>Remarks</h3>

                <p>
                  {selectedReport.remarks ||
                    "No additional remarks."}
                </p>
              </div>

              <div className="lab-report-footer">
                <p>
                  Report generated by Laboratory Department
                </p>
              </div>

            </div>

            {/* MODAL ACTIONS */}
            <div className="result-form-actions no-print">

              <button
                type="button"
                className="result-cancel-btn"
                onClick={closeReport}
              >
                Close
              </button>

              <button
                type="button"
                className="result-save-btn"
                onClick={handlePrintSelected}
              >
                <Printer size={16} />
                Print Report
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default LabReports;

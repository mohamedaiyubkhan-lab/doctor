
import React, { useEffect, useMemo, useState } from "react";

import {
  FileCheck,
  Search,
  Plus,
  Pencil,
  X,
  Save,
  CalendarDays,
  Filter,
  RotateCcw,
} from "lucide-react";

import "../styles/TestResults.css";

const REQUEST_KEY = "doctorMedicalRecords";
const RESULT_KEY = "labTestResults";
const SAMPLE_STATUS_KEY = "labSampleStatuses";
const TEST_STATUS_KEY = "labRequestStatuses";

const RADIOLOGY_CENTRE_KEY = "radiologyReportCentre";
const RADIOLOGY_ENTRY_KEY = "radiologyReportEntries";

const BLOOD_GROUPS = [
  "A+", "A-", "B+", "B-",
  "AB+", "AB-", "O+", "O-"
];

const REPORT_STATUSES = [
  "Pending",
  "Under Review",
  "Completed",
  "Delivered"
];

const readStorage = (key, fallback) => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch (error) {
    console.error(`Error reading ${key}:`, error);
    return fallback;
  }
};

const readArray = (key) => {
  const data = readStorage(key, []);
  return Array.isArray(data) ? data : [];
};

const readObject = (key) => {
  const data = readStorage(key, {});
  return data && typeof data === "object" && !Array.isArray(data)
    ? data
    : {};
};

const cleanName = (value) => {
  if (typeof value === "string") return value.trim();

  if (value && typeof value === "object") {
    return String(
      value.name ||
      value.fullName ||
      // value.radiologistName ||
      value.userName ||
      ""
    ).trim();
  }

  return "";
};

const getRadiologistName = (data) => {
  if (!data || typeof data !== "object") return "";

  const directValues = [
    data.radiologistName,
    data.radiologist,
    data.assignedRadiologistName,
    data.radiologistDetails,
    data.radiologistInfo,
    data.radiologistProfile,
    data.assignedRadiologist
  ];

  for (const value of directValues) {
    const name = cleanName(value);
    if (name) return name;
  }

  const nestedObjects = [
    data.user,
    data.profile,
    data.currentUser,
    data.loggedInUser,
    data.employee,
    data.staff
  ];

  for (const item of nestedObjects) {
    if (!item || typeof item !== "object") continue;

    const role = String(
      item.role ||
      item.designation ||
      item.department ||
      item.userType ||
      ""
    ).toLowerCase();

    const name = cleanName(
      // item.radiologistName ||
      item.name ||
      item.fullName ||
      item.userName
    );

    if (name && role.includes("radiolog")) return name;

    const nestedName = getRadiologistName(item);
    if (nestedName) return nestedName;
  }

  return "";
};

const getLoggedInRadiologistName = () => {
  const possibleKeys = [
    "currentUser",
    "loggedInUser",
    "user",
    "userData",
    "userProfile",
    "userDetails",
    "currentUserData",
    "currentUserProfile",
    "authUser",
    "loginUser",
    "loggedInUserData",
    "radiologist",
    "radiologistProfile",
    "radiologistDetails"
  ];

  for (const key of possibleKeys) {
    const data = readStorage(key, null);
    if (!data) continue;

    const directName = getRadiologistName(data);
    if (directName) return directName;

    if (Array.isArray(data)) {
      const match = data.find((item) => {
        const role = String(
          item?.role ||
          item?.designation ||
          item?.department ||
          item?.userType ||
          ""
        ).toLowerCase();

        return role.includes("radiolog");
      });

      const name = getRadiologistName(match);
      if (name) return name;
    }
  }

  return "";
};

const getPatientId = (item) =>
  String(
    item?.patientId ??
    item?.patientID ??
    item?.patient_id ??
    ""
  ).trim().toLowerCase();

const getPatientName = (item) =>
  String(
    item?.patientName ??
    item?.patient_name ??
    item?.name ??
    ""
  ).trim().toLowerCase();

const getDoctorName = (record) => {
  return (
    record?.doctorName ||
    record?.doctor ||
    record?.physicianName ||
    record?.assignedDoctorName ||
    record?.consultantName ||
    record?.doctorDetails?.name ||
    record?.doctorDetails?.doctorName ||
    record?.doctorInfo?.name ||
    record?.assignedDoctor?.name ||
    "N/A"
  );
};

// Local date in YYYY-MM-DD format.
const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Parse dates without timezone-related calendar-day changes.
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

  // YYYY-MM-DD or ISO date-time.
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    const [, year, month, day] = isoMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  // DD/MM/YYYY, DD-MM-YYYY or DD.MM.YYYY.
  const localMatch = text.match(
    /^(\d{2})[/. -](\d{2})[/. -](\d{4})$/
  );

  if (localMatch) {
    const [, day, month, year] = localMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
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

const generateReportId = () => {
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(100 + Math.random() * 900);

  return `LAB-${timestamp}-${random}`;
};

const emptyForm = {
  reportId: "",
  reportStatus: "Pending",
  // radiologist: "",
  resultValue: "",
  unit: "",
  referenceRange: "",
  interpretation: "Normal",
  bloodGroup: "",
  remarks: "",
  reportDate: today()
};

const getRadiologistFromRadiologyReports = (request) => {
  if (!request) return "";

  const centreReports = readArray(RADIOLOGY_CENTRE_KEY);
  const entryReports = readArray(RADIOLOGY_ENTRY_KEY);

  const allReports = [...centreReports, ...entryReports];

  const requestId = String(request.requestId || "");
  const patientId = getPatientId(request);
  const patientName = getPatientName(request);
  const testName = String(request.testName || "").trim().toLowerCase();

  const matchingReports = allReports.filter((report) => {
    if (!report) return false;

    if (
      requestId &&
      String(report.requestId || "") === requestId
    ) {
      return true;
    }

    const samePatientId =
      patientId &&
      getPatientId(report) === patientId;

    const samePatientName =
      patientName &&
      getPatientName(report) === patientName;

    return Boolean(samePatientId || samePatientName);
  });

  const exactTestMatch = matchingReports.find((report) => {
    const reportTestName = String(
      report.scanName ||
      report.testName ||
      report.scanType ||
      ""
    ).trim().toLowerCase();

    return testName && reportTestName === testName;
  });

  const selectedReport = exactTestMatch || matchingReports[0];

  return getRadiologistName(selectedReport);
};

// Check whether a result date falls within the selected date range.
const isWithinDateRange = (value, startDate, endDate) => {
  const date = toDateOnly(value);

  if (!date) return false;

  if (startDate && date < startDate) return false;
  if (endDate && date > endDate) return false;

  return true;
};

const formatDate = (value) => {
  const date = toDateOnly(value);

  if (!date) return "N/A";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

function TestResults() {
  const [records, setRecords] = useState(() =>
    readArray(REQUEST_KEY)
  );

  const [savedResults, setSavedResults] = useState(() =>
    readObject(RESULT_KEY)
  );

  const [sampleStatuses, setSampleStatuses] = useState(() =>
    readObject(SAMPLE_STATUS_KEY)
  );

  const [testStatuses, setTestStatuses] = useState(() =>
    readObject(TEST_STATUS_KEY)
  );

  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);

  const [formData, setFormData] = useState({
    ...emptyForm
  });

  // From Date and To Date default to today.
  const [fromDate, setFromDate] = useState(today());
  const [toDate, setToDate] = useState(today());

  const refreshData = () => {
    setRecords(readArray(REQUEST_KEY));
    setSavedResults(readObject(RESULT_KEY));
    setSampleStatuses(readObject(SAMPLE_STATUS_KEY));
    setTestStatuses(readObject(TEST_STATUS_KEY));
  };

  useEffect(() => {
    refreshData();

    const events = [
      "storage",
      "doctor-data-updated",
      "lab-results-updated",
      "lab-sample-status-updated",
      "sample-status-updated",
      "lab-test-status-updated",
      "radiology-data-updated",
      "hospital-data-updated"
    ];

    events.forEach((eventName) => {
      window.addEventListener(eventName, refreshData);
    });

    window.addEventListener("focus", refreshData);

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, refreshData);
      });

      window.removeEventListener("focus", refreshData);
    };
  }, []);

  const invalidDateRange =
    Boolean(fromDate && toDate && fromDate > toDate);

  const dateRange = useMemo(() => ({
    start: fromDate ? toDateOnly(fromDate) : null,
    end: toDate ? toDateOnly(toDate) : null
  }), [fromDate, toDate]);

  // Convert Doctor Dashboard laboratory requests into individual rows.
  const results = useMemo(() => {
    if (!Array.isArray(records)) return [];

    return records.flatMap((record, recordIndex) => {
      let labRequests = record.labRequests || [];

      if (typeof labRequests === "string") {
        labRequests = labRequests
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      }

      if (!Array.isArray(labRequests)) return [];

      return labRequests.map((request, testIndex) => {
        const testName =
          typeof request === "string"
            ? request.trim()
            : request?.testName ||
            request?.name ||
            request?.test ||
            "Laboratory Test";

        const requestId =
          `${record.id ?? recordIndex}-${testIndex}-${testName}`;

        const report = savedResults[requestId] || null;

        const savedReportStatus =
          report?.reportStatus ||
          report?.status ||
          (report ? "Completed" : "Pending");

        const requestDate =
          record.createdAt ||
          record.recordDate ||
          record.date ||
          record.appointmentDate ||
          record.createdDate ||
          "";

        return {
          requestId,

          patientName:
            record.patientName ||
            record.name ||
            record.patient ||
            "Unknown Patient",

          patientId:
            record.patientId ||
            record.patientID ||
            record.id ||
            "N/A",

          doctorName: getDoctorName(record),

          testName,

          date:
            report?.reportDate ||
            requestDate,

          sampleStatus:
            sampleStatuses?.[requestId] || "Pending",

          testStatus:
            testStatuses?.[requestId] || "Pending",

          reportStatus: savedReportStatus,

          report
        };
      });
    });
  }, [
    records,
    savedResults,
    sampleStatuses,
    testStatuses
  ]);

  // Apply From Date and To Date filters.
  const dateFilteredResults = useMemo(() => {
    if (invalidDateRange) return [];

    // If both dates are empty, display all results.
    if (!dateRange.start && !dateRange.end) {
      return results;
    }

    return results.filter((item) =>
      isWithinDateRange(
        item.date,
        dateRange.start,
        dateRange.end
      )
    );
  }, [results, dateRange, invalidDateRange]);

  // Search within the selected date range.
  const filteredResults = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) return dateFilteredResults;

    return dateFilteredResults.filter((item) => (
      String(item.patientName).toLowerCase().includes(searchText) ||
      String(item.patientId).toLowerCase().includes(searchText) ||
      String(item.doctorName).toLowerCase().includes(searchText) ||
      String(item.testName).toLowerCase().includes(searchText) ||
      String(item.report?.reportId || "").toLowerCase().includes(searchText) ||
      String(
        item.report?.radiologistName ||
        item.report?.radiologist ||
        ""
      ).toLowerCase().includes(searchText)
    ));
  }, [dateFilteredResults, search]);

  // Summary cards use the selected date range.
  const total = dateFilteredResults.length;

  const completed = dateFilteredResults.filter(
    (item) =>
      item.reportStatus === "Completed" ||
      item.reportStatus === "Delivered"
  ).length;

  const pending = dateFilteredResults.filter(
    (item) =>
      item.reportStatus === "Pending" ||
      item.reportStatus === "Under Review"
  ).length;

  const collected = dateFilteredResults.filter(
    (item) => item.sampleStatus === "Collected"
  ).length;

  const resetDateFilter = () => {
    setFromDate(today());
    setToDate(today());
  };

  const resolveRadiologistName = (item) => {
    const savedName = getRadiologistName(item?.report);
    if (savedName) return savedName;

    const radiologyName = getRadiologistFromRadiologyReports(item);
    if (radiologyName) return radiologyName;

    return getLoggedInRadiologistName();
  };

  const handleAddResult = (item) => {
    setEditingRequest(item);

    setFormData({
      ...emptyForm,
      reportId: generateReportId(),
      reportStatus: "Pending",
      radiologist: resolveRadiologistName(item),
      reportDate: today()
    });

    setShowForm(true);
  };

  const handleEditResult = (item) => {
    setEditingRequest(item);

    // const existingRadiologist =
    //   getRadiologistName(item.report);

    setFormData({
      reportId:
        item.report?.reportId || generateReportId(),

      reportStatus:
        item.report?.reportStatus ||
        item.report?.status ||
        "Completed",

      // radiologist:
      //   existingRadiologist ||
      //   resolveRadiologistName(item),

      resultValue: String(item.report?.resultValue ?? ""),
      unit: String(item.report?.unit ?? ""),
      referenceRange: String(item.report?.referenceRange ?? ""),

      interpretation:
        item.report?.interpretation || "Normal",

      bloodGroup: item.report?.bloodGroup || "",
      remarks: item.report?.remarks || "",

      reportDate:
        item.report?.reportDate || today()
    });

    setShowForm(true);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSaveResult = (e) => {
    e.preventDefault();

    if (!editingRequest) return;

    const reportId = String(formData.reportId || "").trim();

    // const radiologistName = String(
    //   formData.radiologist || ""
    // ).trim();

    const resultValue = String(
      formData.resultValue || ""
    ).trim();

    if (!resultValue) {
      alert("Please enter the test result.");
      return;
    }

    if (!reportId) {
      alert("Please enter the Report ID.");
      return;
    }

    // if (!radiologistName) {
    //   alert("Please enter the radiologist name.");
    //   return;
    // }

    if (!formData.reportDate) {
      alert("Please select the report date.");
      return;
    }

    if (!toDateOnly(formData.reportDate)) {
      alert("Please select a valid report date.");
      return;
    }

    if (!REPORT_STATUSES.includes(formData.reportStatus)) {
      alert("Please select a valid report status.");
      return;
    }

    const now = new Date().toISOString();

    const updatedReport = {
      ...formData,

      reportId,
      reportStatus: formData.reportStatus,

      // radiologist: radiologistName,
      // radiologistName,

      resultValue,
      unit: String(formData.unit || "").trim(),
      referenceRange: String(formData.referenceRange || "").trim(),
      bloodGroup: formData.bloodGroup,
      remarks: String(formData.remarks || "").trim(),

      patientName: editingRequest.patientName,
      patientId: editingRequest.patientId,
      doctorName: editingRequest.doctorName,
      testName: editingRequest.testName,
      requestId: editingRequest.requestId,

      updatedAt: now
    };

    const currentResults = readObject(RESULT_KEY);
    const currentStatuses = readObject(TEST_STATUS_KEY);

    const updatedResults = {
      ...currentResults,
      [editingRequest.requestId]: updatedReport
    };

    const updatedTestStatuses = {
      ...currentStatuses,
      [editingRequest.requestId]:
        ["Completed", "Delivered"].includes(formData.reportStatus)
          ? "Completed"
          : "Pending"
    };

    try {
      localStorage.setItem(
        RESULT_KEY,
        JSON.stringify(updatedResults)
      );

      localStorage.setItem(
        TEST_STATUS_KEY,
        JSON.stringify(updatedTestStatuses)
      );

      setSavedResults(updatedResults);
      setTestStatuses(updatedTestStatuses);

      window.dispatchEvent(
        new Event("lab-results-updated")
      );

      window.dispatchEvent(
        new Event("lab-test-status-updated")
      );

      window.dispatchEvent(
        new Event("hospital-data-updated")
      );

      setShowForm(false);
      setEditingRequest(null);
      setFormData({ ...emptyForm });

      alert("Test result saved successfully.");
    } catch (error) {
      console.error("Error saving test result:", error);
      alert("Unable to save the test result. Please try again.");
    }
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingRequest(null);
    setFormData({ ...emptyForm });
  };

  const getStatusClass = (status) => {
    switch (status) {
      case "Completed":
      case "Delivered":
        return "completed";

      case "Under Review":
        return "under-review";

      default:
        return "pending";
    }
  };

  return (
    <div className="module-page">

      {/* PAGE HEADER */}
      <div className="page-title-row">
        <div>
          <h1>Test Results</h1>
          <p>
            Enter, update and review patient laboratory test results.
          </p>
        </div>

        <div className="today-date">
          <CalendarDays size={17} />
          {new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
          })}
        </div>
      </div>

      {/* DATE FILTER */}
      <div className="lab-date-filter-card">

        <div className="lab-date-filter-title">
          <div className="lab-date-filter-icon">
            <Filter size={19} />
          </div>

          <div>
            <h3>Date Filter</h3>
            <p>Filter laboratory test results by date range.</p>
          </div>
        </div>

        <div className="lab-date-filter-controls">

          <div className="lab-date-input">
            <label htmlFor="testResultStartDate">
              From Date
            </label>

            <input
              id="testResultStartDate"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) =>
                setFromDate(event.target.value)
              }
            />
          </div>

          <div className="lab-date-input">
            <label htmlFor="testResultEndDate">
              To Date
            </label>

            <input
              id="testResultEndDate"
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
            className="lab-date-reset"
            onClick={resetDateFilter}
          >
            <RotateCcw size={16} />
            Today
          </button>

        </div>

        {invalidDateRange && (
          <p className="lab-date-error">
            From Date must not be later than To Date.
          </p>
        )}

        <div className="lab-date-filter-info">
          <CalendarDays size={15} />

          <span>
            {fromDate || toDate
              ? `Showing results from ${fromDate || "Any Date"} to ${toDate || "Any Date"}`
              : "Showing all available laboratory results"}
          </span>
        </div>

      </div>

      {/* SUMMARY CARDS */}
      <div className="module-summary">

        <div>
          <span>Total Requests</span>
          <h2>{total}</h2>
        </div>

        <div>
          <span>Completed Reports</span>
          <h2>{completed}</h2>
        </div>

        <div>
          <span>Collected Samples</span>
          <h2>{collected}</h2>
        </div>

        <div>
          <span>Pending Reports</span>
          <h2>{pending}</h2>
        </div>

      </div>

      {/* LABORATORY RESULTS TABLE */}
      <div className="module-card">

        <div className="module-toolbar">
          <h3>
            <FileCheck size={19} />
            Laboratory Results
          </h3>

          <div className="module-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search patient, test, report ID or radiologist..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">

            <thead>
              <tr>
                <th>Patient</th>
                <th>Patient ID</th>
                <th>Doctor Name</th>
                <th>Test Name</th>
                <th>Report ID</th>

                <th>Sample Status</th>
                <th>Test Status</th>
                <th>Report Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredResults.length > 0 ? (
                filteredResults.map((item) => {
                  const radiologist =
                    getRadiologistName(item.report) ||
                    getRadiologistFromRadiologyReports(item);

                  return (
                    <tr key={item.requestId}>

                      <td>
                        <strong>{item.patientName}</strong>
                      </td>

                      <td>{item.patientId}</td>

                      <td>{item.doctorName}</td>

                      <td>{item.testName}</td>

                      <td>{item.report?.reportId || "N/A"}</td>

                      {/* <td>{radiologist || "N/A"}</td> */}

                      <td>
                        <span
                          className={`status-badge ${item.sampleStatus === "Collected"
                            ? "completed"
                            : "pending"
                            }`}
                        >
                          {item.sampleStatus}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`status-badge ${item.testStatus === "Completed"
                            ? "completed"
                            : "pending"
                            }`}
                        >
                          {item.testStatus}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`status-badge ${getStatusClass(
                            item.reportStatus
                          )}`}
                        >
                          {item.reportStatus}
                        </span>
                      </td>

                      <td>{formatDate(item.date)}</td>

                      <td>
                        {item.report ? (
                          <button
                            type="button"
                            className="result-action-btn edit-result-btn"
                            onClick={() => handleEditResult(item)}
                          >
                            <Pencil size={15} />
                            Edit
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="result-action-btn add-result-btn"
                            onClick={() => handleAddResult(item)}
                          >
                            <Plus size={15} />
                            Add Result
                          </button>
                        )}
                      </td>

                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan="11"
                    style={{
                      textAlign: "center",
                      padding: "35px"
                    }}
                  >
                    {invalidDateRange
                      ? "Please select a valid date range."
                      : search
                        ? "No laboratory results match your search in the selected date range."
                        : "No laboratory requests found for the selected date range."}
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>

        <div className="lab-result-footer">
          Showing {filteredResults.length} of {dateFilteredResults.length} records
        </div>

      </div>

      {/* ADD / EDIT RESULT MODAL */}
      {showForm && editingRequest && (
        <div className="result-modal-overlay">
          <div className="result-modal">

            <div className="result-modal-header">
              <div>
                <h2>
                  {savedResults[editingRequest.requestId]
                    ? "Edit Test Result"
                    : "Add Test Result"}
                </h2>

                <p>
                  Enter the patient's laboratory report details.
                </p>
              </div>

              <button
                type="button"
                className="result-close-btn"
                onClick={closeForm}
              >
                <X size={21} />
              </button>
            </div>

            <div className="result-patient-info">

              <div>
                <span>Patient Name</span>
                <strong>{editingRequest.patientName}</strong>
              </div>

              <div>
                <span>Patient ID</span>
                <strong>{editingRequest.patientId}</strong>
              </div>

              <div>
                <span>Doctor Name</span>
                <strong>{editingRequest.doctorName}</strong>
              </div>

              <div>
                <span>Test Name</span>
                <strong>{editingRequest.testName}</strong>
              </div>

              <div>
                <span>Sample Status</span>
                <strong>{editingRequest.sampleStatus}</strong>
              </div>

            </div>

            <form onSubmit={handleSaveResult}>

              <div className="result-form-grid">

                <div className="result-form-group">
                  <label>Report ID *</label>

                  <input
                    type="text"
                    name="reportId"
                    placeholder="Enter report ID"
                    value={formData.reportId}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="result-form-group">
                  <label>Report Status *</label>

                  <select
                    name="reportStatus"
                    value={formData.reportStatus}
                    onChange={handleInputChange}
                    required
                  >
                    {REPORT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                {/* <div className="result-form-group">
                  <label>Radiologist *</label>

                  <input
                    type="text"
                    name="radiologist"
                    placeholder="Enter radiologist name"
                    value={formData.radiologist}
                    onChange={handleInputChange}
                    required
                  />
                </div> */}

                <div className="result-form-group">
                  <label>Test Result *</label>

                  <input
                    type="text"
                    name="resultValue"
                    placeholder="Enter test result"
                    value={formData.resultValue}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="result-form-group">
                  <label>Unit</label>

                  <input
                    type="text"
                    name="unit"
                    placeholder="Example: mg/dL"
                    value={formData.unit}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="result-form-group">
                  <label>Range</label>

                  <input
                    type="text"
                    name="referenceRange"
                    placeholder="Example: 70 - 100"
                    value={formData.referenceRange}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="result-form-group">
                  <label>Interpretation</label>

                  <select
                    name="interpretation"
                    value={formData.interpretation}
                    onChange={handleInputChange}
                  >
                    <option value="Normal">Normal</option>
                    <option value="Abnormal">Abnormal</option>
                    <option value="Critical">Critical</option>
                    <option value="Inconclusive">Inconclusive</option>
                  </select>
                </div>

                <div className="result-form-group">
                  <label>Blood Group</label>

                  <select
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleInputChange}
                  >
                    <option value="">Select Blood Group</option>

                    {BLOOD_GROUPS.map((group) => (
                      <option key={group} value={group}>
                        {group}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="result-form-group">
                  <label>Report Date</label>

                  <input
                    type="date"
                    name="reportDate"
                    value={formData.reportDate}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="result-form-group full-width">
                  <label>Remarks</label>

                  <textarea
                    name="remarks"
                    placeholder="Enter additional observations or remarks..."
                    value={formData.remarks}
                    onChange={handleInputChange}
                    rows="4"
                  />
                </div>

              </div>

              <div className="result-form-actions">

                <button
                  type="button"
                  className="result-cancel-btn"
                  onClick={closeForm}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="result-save-btn"
                >
                  <Save size={17} />
                  Save Result
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default TestResults;

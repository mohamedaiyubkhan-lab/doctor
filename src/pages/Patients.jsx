
import React, { useEffect, useMemo, useState } from "react";

import {
  Users,
  Search,
  Eye,
  X,
  Phone,
  UserRound,
  Activity,
  CalendarDays,
  Stethoscope,
  Mail,
  MapPin,
  Droplets
} from "lucide-react";

import { getAppointments } from "../utils/appointmentStorage";

import "./Patients.css";

const PATIENT_KEY = "hospitalPatients";

/* -----------------------------------------
   DATE HELPERS
----------------------------------------- */

// Get local date in YYYY-MM-DD format
const getLocalDateKey = (value = new Date()) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Normalize date formats to YYYY-MM-DD
const normalizeAppointmentDate = (value) => {
  if (!value) return "";

  const dateString = String(value).trim();

  // YYYY-MM-DD or ISO date/time
  const isoMatch = dateString.match(
    /^(\d{4})-(\d{2})-(\d{2})/
  );

  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // DD/MM/YYYY, DD-MM-YYYY or DD.MM.YYYY
  const localMatch = dateString.match(
    /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/
  );

  if (localMatch) {
    const day = Number(localMatch[1]);
    const month = Number(localMatch[2]);
    const year = Number(localMatch[3]);

    const parsed = new Date(year, month - 1, day);

    if (
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      return "";
    }

    return getLocalDateKey(parsed);
  }

  const parsed = new Date(dateString);

  if (Number.isNaN(parsed.getTime())) return "";

  return getLocalDateKey(parsed);
};

// Get appointment date from supported field names
const getAppointmentDate = (appointment) => {
  return normalizeAppointmentDate(
    appointment?.appointmentDate ||
    appointment?.date ||
    appointment?.bookingDate ||
    appointment?.scheduledDate ||
    appointment?.createdAt ||
    ""
  );
};

// Get weekday from normalized date
const getAppointmentDay = (date) => {
  if (!date) return "";

  const [year, month, day] = date.split("-").map(Number);

  const parsedDate = new Date(year, month - 1, day);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleDateString("en-US", {
    weekday: "long"
  });
};

// Format date for display
const formatDate = (date) => {
  if (!date) return "-";

  const normalizedDate = normalizeAppointmentDate(date);

  if (!normalizedDate) return String(date);

  const [year, month, day] = normalizedDate.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }
  );
};

// Format time for display
const formatTime = (time) => {
  if (!time) return "-";

  const timeString = String(time).trim();

  if (/AM|PM/i.test(timeString)) {
    return timeString;
  }

  const match = timeString.match(
    /^(\d{1,2}):(\d{2})(?::\d{2})?$/
  );

  if (!match) return timeString;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return timeString;
  }

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit"
  });
};

/* -----------------------------------------
   STORAGE HELPERS
----------------------------------------- */

// Safely read registered patients
const readRegisteredPatients = () => {
  try {
    const data = JSON.parse(
      localStorage.getItem(PATIENT_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Patient storage error:", error);
    return [];
  }
};

// Safely read a field
const getValue = (source, keys) => {
  for (const key of keys) {
    const value = source?.[key];

    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
    ) {
      return String(value).trim();
    }
  }

  return "";
};

// Normalize patient details
const normalizePatient = (rawPatient = {}) => {
  const details =
    rawPatient.patientDetails ||
    rawPatient.patientInfo ||
    rawPatient.personalDetails ||
    {};

  return {
    id:
      getValue(rawPatient, [
        "patientId",
        "patient_id",
        "id"
      ]) ||
      getValue(details, [
        "patientId",
        "patient_id",
        "id"
      ]),

    name:
      getValue(rawPatient, [
        "name",
        "patientName",
        "patient"
      ]) ||
      getValue(details, [
        "name",
        "patientName",
        "patient"
      ]),

    age:
      getValue(rawPatient, [
        "age",
        "patientAge"
      ]) ||
      getValue(details, [
        "age",
        "patientAge"
      ]),

    gender:
      getValue(rawPatient, [
        "gender",
        "patientGender"
      ]) ||
      getValue(details, [
        "gender",
        "patientGender"
      ]),

    phone:
      getValue(rawPatient, [
        "phone",
        "mobile",
        "mobileNumber",
        "phoneNumber",
        "patientPhone",
        "contactNumber"
      ]) ||
      getValue(details, [
        "phone",
        "mobile",
        "mobileNumber",
        "phoneNumber"
      ]),

    email:
      getValue(rawPatient, [
        "email",
        "patientEmail",
        "emailAddress"
      ]) ||
      getValue(details, [
        "email",
        "patientEmail",
        "emailAddress"
      ]),

    bloodGroup:
      getValue(rawPatient, [
        "bloodGroup",
        "bloodType",
        "patientBloodGroup",
        "blood_group"
      ]) ||
      getValue(details, [
        "bloodGroup",
        "bloodType",
        "blood_group"
      ]),

    address:
      getValue(rawPatient, [
        "address",
        "patientAddress",
        "fullAddress"
      ]) ||
      getValue(details, [
        "address",
        "patientAddress",
        "fullAddress"
      ])
  };
};

// Compare patients using ID, phone, then name
const isSamePatient = (first = {}, second = {}) => {
  if (
    first.id &&
    second.id &&
    String(first.id).trim().toLowerCase() ===
    String(second.id).trim().toLowerCase()
  ) {
    return true;
  }

  const firstPhone = String(first.phone || "").replace(/\D/g, "");
  const secondPhone = String(second.phone || "").replace(/\D/g, "");

  if (
    firstPhone &&
    secondPhone &&
    firstPhone === secondPhone
  ) {
    return true;
  }

  return Boolean(
    first.name &&
    second.name &&
    first.name.trim().toLowerCase() ===
    second.name.trim().toLowerCase()
  );
};

// Create a consistent patient key
const getPatientKey = (patient, index = 0) => {
  if (patient.id) {
    return `id:${patient.id.toLowerCase()}`;
  }

  const phone = String(patient.phone || "").replace(/\D/g, "");

  if (phone) {
    return `phone:${phone}`;
  }

  if (patient.name) {
    return `name:${patient.name.trim().toLowerCase()}`;
  }

  return `unknown:${index}`;
};

// Merge patient information without overwriting existing details
const mergePatientDetails = (existing, incoming) => {
  const fields = [
    "id",
    "name",
    "age",
    "gender",
    "phone",
    "email",
    "bloodGroup",
    "address"
  ];

  const merged = { ...existing };

  fields.forEach((field) => {
    if (!merged[field] && incoming[field]) {
      merged[field] = incoming[field];
    }
  });

  return merged;
};

/* -----------------------------------------
   MAIN COMPONENT
----------------------------------------- */

function Patients() {
  const [patients, setPatients] = useState([]);

  const [search, setSearch] = useState("");

  const [viewPatient, setViewPatient] = useState(null);

  // Default selected date is today
  const [selectedDate, setSelectedDate] = useState(
    getLocalDateKey()
  );

  const [selectedDay, setSelectedDay] = useState("");

  /* -----------------------------------------
     LOAD PATIENTS
  ----------------------------------------- */

  const loadPatients = () => {
    const registeredPatients = readRegisteredPatients();

    let appointments = [];

    try {
      const saved = getAppointments();

      appointments = Array.isArray(saved) ? saved : [];
    } catch (error) {
      console.error("Appointment loading error:", error);
    }

    const patientMap = new Map();

    // Load Reception registered patients
    registeredPatients.forEach((rawPatient, index) => {
      const patient = normalizePatient(rawPatient);

      if (!patient.name && !patient.id) return;

      let matchedKey = null;

      for (const [key, existing] of patientMap.entries()) {
        if (isSamePatient(existing, patient)) {
          matchedKey = key;
          break;
        }
      }

      if (matchedKey !== null) {
        const existing = patientMap.get(matchedKey);

        patientMap.set(
          matchedKey,
          mergePatientDetails(existing, patient)
        );
      } else {
        const key = getPatientKey(patient, index);

        patientMap.set(key, {
          ...patient,
          appointments: []
        });
      }
    });

    // Attach Reception appointment history
    appointments.forEach((appointment, index) => {
      const patient = normalizePatient({
        ...appointment,

        name:
          appointment.patientName ||
          appointment.patient ||
          appointment.name ||
          "",

        id:
          appointment.patientId ||
          appointment.patient_id ||
          appointment.id ||
          "",

        phone:
          appointment.phone ||
          appointment.mobile ||
          appointment.mobileNumber ||
          appointment.patientPhone ||
          "",

        email:
          appointment.email ||
          appointment.patientEmail ||
          "",

        bloodGroup:
          appointment.bloodGroup ||
          appointment.patientBloodGroup ||
          "",

        address:
          appointment.address ||
          appointment.patientAddress ||
          ""
      });

      if (!patient.name && !patient.id) return;

      const history = {
        date:
          appointment.appointmentDate ||
          appointment.date ||
          appointment.bookingDate ||
          appointment.scheduledDate ||
          "",

        time:
          appointment.appointmentTime ||
          appointment.time ||
          "",

        doctor:
          appointment.doctorName ||
          appointment.doctor ||
          "Not assigned",

        reason:
          appointment.reason ||
          appointment.visitReason ||
          "General Consultation",

        status:
          appointment.status ||
          "Pending"
      };

      let matchedKey = null;

      for (const [key, existing] of patientMap.entries()) {
        if (isSamePatient(existing, patient)) {
          matchedKey = key;
          break;
        }
      }

      if (matchedKey !== null) {
        const existing = patientMap.get(matchedKey);

        patientMap.set(matchedKey, {
          ...mergePatientDetails(existing, patient),

          appointments: [
            ...(existing.appointments || []),
            history
          ]
        });
      } else {
        const key = getPatientKey(patient, index);

        const existing = patientMap.get(key);

        if (existing) {
          patientMap.set(key, {
            ...mergePatientDetails(existing, patient),

            appointments: [
              ...(existing.appointments || []),
              history
            ]
          });
        } else {
          patientMap.set(key, {
            ...patient,
            appointments: [history]
          });
        }
      }
    });

    const result = Array.from(patientMap.values());

    // Sort patient names alphabetically
    result.sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );

    setPatients(result);

    // Keep the opened patient updated after storage refresh
    setViewPatient((previous) => {
      if (!previous) return null;

      return (
        result.find((patient) =>
          isSamePatient(patient, previous)
        ) || null
      );
    });
  };

  /* -----------------------------------------
     REFRESH EVENTS
  ----------------------------------------- */

  useEffect(() => {
    loadPatients();

    const refresh = () => loadPatients();

    window.addEventListener("patients-updated", refresh);
    window.addEventListener("appointments-updated", refresh);
    window.addEventListener("hospital-data-updated", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      window.removeEventListener("patients-updated", refresh);
      window.removeEventListener("appointments-updated", refresh);
      window.removeEventListener("hospital-data-updated", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  /* -----------------------------------------
     DATE FILTERED PATIENTS
  ----------------------------------------- */

  // First filter the appointment history by selected date/day.
  // Patients without matching appointments are hidden when
  // either appointment filter is active.
  const dateFilteredPatients = useMemo(() => {
    const hasDateOrDayFilter = Boolean(
      selectedDate || selectedDay
    );

    if (!hasDateOrDayFilter) {
      return patients;
    }

    return patients
      .map((patient) => {
        const matchingAppointments = (
          patient.appointments || []
        ).filter((appointment) => {
          const appointmentDate = getAppointmentDate(appointment);

          const appointmentDay =
            getAppointmentDay(appointmentDate);

          const matchesDate =
            !selectedDate ||
            appointmentDate === selectedDate;

          const matchesDay =
            !selectedDay ||
            appointmentDay === selectedDay;

          return matchesDate && matchesDay;
        });

        if (matchingAppointments.length === 0) {
          return null;
        }

        return {
          ...patient,
          appointments: matchingAppointments
        };
      })
      .filter(Boolean);
  }, [patients, selectedDate, selectedDay]);

  /* -----------------------------------------
     SEARCH FILTER
  ----------------------------------------- */

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return dateFilteredPatients;

    return dateFilteredPatients.filter((patient) => {
      return (
        (patient.name || "").toLowerCase().includes(query) ||
        (patient.phone || "").toLowerCase().includes(query) ||
        (patient.email || "").toLowerCase().includes(query) ||
        (patient.id || "").toLowerCase().includes(query) ||
        (patient.bloodGroup || "").toLowerCase().includes(query) ||
        (patient.gender || "").toLowerCase().includes(query)
      );
    });
  }, [dateFilteredPatients, search]);

  /* -----------------------------------------
     STATISTICS
  ----------------------------------------- */

  // Statistics follow the selected date/day filters
  const maleCount = dateFilteredPatients.filter(
    (patient) =>
      (patient.gender || "").toLowerCase() === "male"
  ).length;

  const femaleCount = dateFilteredPatients.filter(
    (patient) =>
      (patient.gender || "").toLowerCase() === "female"
  ).length;

  const totalAppointments = dateFilteredPatients.reduce(
    (total, patient) =>
      total + (patient.appointments || []).length,
    0
  );

  /* -----------------------------------------
     FILTER ACTIONS
  ----------------------------------------- */

  const clearDateFilters = () => {
    // Return to today's appointments
    setSelectedDate(getLocalDateKey());
    setSelectedDay("");
  };

  const showAllDates = () => {
    setSelectedDate("");
    setSelectedDay("");
  };

  const showToday = () => {
    setSelectedDate(getLocalDateKey());
    setSelectedDay("");
  };

  const selectedDateLabel = selectedDate
    ? formatDate(selectedDate)
    : "All Dates";

  /* -----------------------------------------
     RENDER
  ----------------------------------------- */

  return (
    <div className="patients-page">

      {/* Header */}
      <div className="patients-header">
        <div>
          <span className="patients-label">
            DOCTOR PORTAL
          </span>

          <h1>Patient Records</h1>

          <p>
            View registered patient information and appointment history.
          </p>
        </div>

        <div className="patients-header-icon">
          <Users size={36} />
        </div>
      </div>

      {/* Statistics */}
      <div className="patients-stats">

        <div className="patient-stat-card">
          <div className="patient-stat-icon blue">
            <Users size={23} />
          </div>

          <div>
            <h2>{dateFilteredPatients.length}</h2>
            <p>Patients</p>
          </div>
        </div>

        <div className="patient-stat-card">
          <div className="patient-stat-icon purple">
            <UserRound size={23} />
          </div>

          <div>
            <h2>{maleCount}</h2>
            <p>Male Patients</p>
          </div>
        </div>

        <div className="patient-stat-card">
          <div className="patient-stat-icon pink">
            <Users size={23} />
          </div>

          <div>
            <h2>{femaleCount}</h2>
            <p>Female Patients</p>
          </div>
        </div>

        <div className="patient-stat-card">
          <div className="patient-stat-icon green">
            <Activity size={23} />
          </div>

          <div>
            <h2>{totalAppointments}</h2>
            <p>Appointments</p>
          </div>
        </div>

      </div>

      {/* Patient Table */}
      <div className="patients-table-card">

        <div className="patients-table-heading">
          <div>
            <h2>Patient Records</h2>

            <p>
              {selectedDate
                ? `Appointments for ${selectedDateLabel}`
                : selectedDay
                  ? `Appointments on ${selectedDay}`
                  : "All registered patients and appointment history"}
            </p>
          </div>

          <span className="patient-record-count">
            {filteredPatients.length} Patients
          </span>
        </div>

        {/* Search and Date / Day Filters */}
        <div className="patients-toolbar">

          <div className="patients-search">
            <Search size={19} />

            <input
              type="text"
              placeholder="Search by patient name, ID, phone or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="patient-date-filter">

            <div className="patient-filter-group">
              <CalendarDays size={17} />

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                title="Filter by appointment date"
                aria-label="Filter by appointment date"
              />
            </div>

            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              title="Filter by appointment weekday"
              aria-label="Filter by appointment weekday"
            >
              <option value="">All Days</option>
              <option value="Monday">Monday</option>
              <option value="Tuesday">Tuesday</option>
              <option value="Wednesday">Wednesday</option>
              <option value="Thursday">Thursday</option>
              <option value="Friday">Friday</option>
              <option value="Saturday">Saturday</option>
              <option value="Sunday">Sunday</option>
            </select>

            <button
              type="button"
              className="patient-filter-clear"
              onClick={showToday}
            >
              Today
            </button>

            <button
              type="button"
              className="patient-filter-clear"
              onClick={showAllDates}
            >
              All Dates
            </button>

          </div>
        </div>

        {/* Active Filter Information */}
        <div className="patient-filter-info">
          <span>
            <CalendarDays size={15} />

            {selectedDate
              ? `Selected Date: ${selectedDateLabel}`
              : "Showing all appointment dates"}
          </span>

          {selectedDay && (
            <span>
              Weekday: {selectedDay}
            </span>
          )}

          <span>
            {dateFilteredPatients.length} matching patients
          </span>
        </div>

        {/* Patient Table */}
        <div className="patients-table-wrapper">
          <table className="patients-table">

            <thead>
              <tr>
                <th>Patient Details</th>
                <th>Patient ID</th>
                <th>Age / Gender</th>
                <th>Phone</th>
                <th>Appointments</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredPatients.length > 0 ? (
                filteredPatients.map((patient, index) => (
                  <tr
                    key={
                      patient.id ||
                      patient.phone ||
                      `${patient.name}-${index}`
                    }
                  >
                    <td>
                      <div className="patient-profile-cell">
                        <div className="patient-profile-avatar">
                          <UserRound size={19} />
                        </div>

                        <div>
                          <h4>{patient.name || "Unknown Patient"}</h4>
                          <p>{patient.email || "No email"}</p>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="patient-id">
                        {patient.id || "-"}
                      </span>
                    </td>

                    <td>
                      {patient.age || "-"} /{" "}
                      {patient.gender || "-"}
                    </td>

                    <td>
                      <span className="patient-phone">
                        <Phone size={14} />
                        {patient.phone || "-"}
                      </span>
                    </td>

                    <td>
                      <span className="blood-group">
                        {(patient.appointments || []).length}
                      </span>
                    </td>

                    <td>
                      <div className="patient-actions">
                        <button
                          type="button"
                          title="View patient"
                          className="patient-view-btn"
                          onClick={() => setViewPatient(patient)}
                        >
                          <Eye size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6">
                    <div className="patients-empty">
                      <Users size={42} />

                      <h3>No patients found</h3>

                      <p>
                        {search
                          ? "No patients match your search and selected filters."
                          : selectedDate
                            ? `No appointments found for ${selectedDateLabel}.`
                            : selectedDay
                              ? `No appointments found on ${selectedDay}.`
                              : "No registered patients or Reception appointments found."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>
      </div>

      {/* View Patient Modal */}
      {viewPatient && (
        <div
          className="patient-modal-overlay"
          onClick={() => setViewPatient(null)}
        >
          <div
            className="patient-modal patient-view-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="patient-modal-header">
              <div>
                <h2>Patient Details</h2>

                <p>
                  Patient information and appointment history
                </p>
              </div>

              <button
                type="button"
                className="patient-close-btn"
                onClick={() => setViewPatient(null)}
              >
                <X size={21} />
              </button>
            </div>

            <div className="patient-detail-profile">
              <div className="patient-detail-avatar">
                <UserRound size={32} />
              </div>

              <h3>{viewPatient.name || "Unknown Patient"}</h3>

              <span>
                {viewPatient.id || "No Patient ID"}
              </span>
            </div>

            {/* Patient Information */}
            <div className="patient-detail-grid">

              <div>
                <span>Age</span>
                <strong>{viewPatient.age || "-"}</strong>
              </div>

              <div>
                <span>Gender</span>
                <strong>{viewPatient.gender || "-"}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>
                  <Phone size={14} />
                  {viewPatient.phone || "-"}
                </strong>
              </div>

              <div>
                <span>Email</span>
                <strong>
                  <Mail size={14} />
                  {viewPatient.email || "-"}
                </strong>
              </div>

              <div>
                <span>Blood Group</span>
                <strong>
                  <Droplets size={14} />
                  {viewPatient.bloodGroup || "-"}
                </strong>
              </div>

              <div>
                <span>Address</span>
                <strong>
                  <MapPin size={14} />
                  {viewPatient.address || "-"}
                </strong>
              </div>

            </div>

            {/* Appointment History */}
            <div className="patient-appointment-history">
              <h3>
                <CalendarDays size={19} />
                Appointment History
              </h3>

              {viewPatient.appointments?.length > 0 ? (
                viewPatient.appointments
                  .slice()
                  .sort((a, b) => {
                    const dateA = getAppointmentDate(a);
                    const dateB = getAppointmentDate(b);

                    return dateB.localeCompare(dateA);
                  })
                  .map((appointment, index) => (
                    <div
                      className="patient-appointment-item"
                      key={`${getAppointmentDate(appointment)}-${appointment.time}-${index}`}
                    >
                      <div>
                        <strong>
                          {formatDate(appointment.date)}
                        </strong>

                        <p>
                          {formatTime(appointment.time)}
                        </p>
                      </div>

                      <div>
                        <strong>
                          <Stethoscope size={14} />
                          {appointment.doctor || "Not assigned"}
                        </strong>

                        <p>{appointment.reason || "General Consultation"}</p>
                      </div>

                      <span className="patient-appointment-status">
                        {appointment.status || "Pending"}
                      </span>
                    </div>
                  ))
              ) : (
                <p>No appointment history available.</p>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Patients;

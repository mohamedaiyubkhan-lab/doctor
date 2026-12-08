
import React, { useEffect, useMemo, useState } from "react";

import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  X,
  Printer,
  Pill,
  ClipboardList,
  CalendarDays,
  UserRound,
  FileText,
  ChevronDown
} from "lucide-react";

import { getSavedData, saveData } from "../utils/storage";
import { getAppointments } from "../utils/appointmentStorage";
import "./Prescriptions.css";

const PRESCRIPTION_KEY = "doctorPrescriptions";
const PHARMACY_MEDICINE_KEY = "pharmacyMedicines";
const PATIENT_KEY = "hospitalPatients";

/* -----------------------------------------
   DATE HELPERS
----------------------------------------- */

const getLocalDateKey = (value = new Date()) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getToday = () => getLocalDateKey();

const normalizeDate = (value) => {
  if (!value) return "";

  const raw = String(value).trim();

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const localMatch = raw.match(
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

  const parsed = new Date(raw);

  return Number.isNaN(parsed.getTime())
    ? ""
    : getLocalDateKey(parsed);
};

const getPrescriptionDate = (prescription) => {
  return normalizeDate(
    prescription?.prescriptionDate ||
    prescription?.date ||
    prescription?.createdAt ||
    ""
  );
};

const getWeekday = (dateValue) => {
  const normalized = normalizeDate(dateValue);

  if (!normalized) return "";

  const [year, month, day] = normalized.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(
    "en-US",
    { weekday: "long" }
  );
};

const formatDate = (value) => {
  const normalized = normalizeDate(value);

  if (!normalized) return value || "-";

  const [year, month, day] = normalized.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }
  );
};

/* -----------------------------------------
   DEFAULT FORM
----------------------------------------- */

const emptyMedicine = {
  name: "",
  dosage: "",
  frequency: "",
  duration: "",
  quantity: "",
  instructions: ""
};

const emptyForm = {
  patientName: "",
  patientId: "",
  prescriptionDate: getToday(),
  diagnosis: "",
  medicines: [{ ...emptyMedicine }],
  notes: ""
};

/* -----------------------------------------
   PATIENT HELPERS
----------------------------------------- */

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

const normalizePatient = (raw = {}) => {
  const details =
    raw.patientDetails ||
    raw.patientInfo ||
    raw.personalDetails ||
    {};

  return {
    patientName:
      getValue(raw, [
        "patientName",
        "name",
        "patient"
      ]) ||
      getValue(details, [
        "patientName",
        "name"
      ]),

    patientId:
      getValue(raw, [
        "patientId",
        "patient_id",
        "id"
      ]) ||
      getValue(details, [
        "patientId",
        "patient_id",
        "id"
      ]),

    phone:
      getValue(raw, [
        "phone",
        "mobile",
        "mobileNumber",
        "phoneNumber",
        "patientPhone"
      ]) ||
      getValue(details, [
        "phone",
        "mobile",
        "mobileNumber"
      ]),

    age:
      getValue(raw, ["age", "patientAge"]) ||
      getValue(details, ["age"]),

    gender:
      getValue(raw, ["gender", "patientGender"]) ||
      getValue(details, ["gender"])
  };
};

const isSamePatient = (first, second) => {
  if (
    first.patientId &&
    second.patientId &&
    first.patientId.toLowerCase() ===
    second.patientId.toLowerCase()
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
    first.patientName &&
    second.patientName &&
    first.patientName.trim().toLowerCase() ===
    second.patientName.trim().toLowerCase()
  );
};

const mergePatient = (existing, incoming) => ({
  patientName: existing.patientName || incoming.patientName,
  patientId: existing.patientId || incoming.patientId,
  phone: existing.phone || incoming.phone,
  age: existing.age || incoming.age,
  gender: existing.gender || incoming.gender
});

const getPatientKey = (patient, index) => {
  if (patient.patientId) {
    return `id:${patient.patientId.toLowerCase()}`;
  }

  const phone = String(patient.phone || "").replace(/\D/g, "");

  if (phone) return `phone:${phone}`;

  if (patient.patientName) {
    return `name:${patient.patientName.toLowerCase()}`;
  }

  return `unknown:${index}`;
};

/* -----------------------------------------
   MAIN COMPONENT
----------------------------------------- */

function Prescriptions() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [availableMedicines, setAvailableMedicines] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");

  const [selectedDate, setSelectedDate] = useState(getToday());
  const [selectedDay, setSelectedDay] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewPrescription, setViewPrescription] = useState(null);

  const [form, setForm] = useState({ ...emptyForm });

  const [patientSearch, setPatientSearch] = useState("");
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);

  /* -----------------------------------------
     LOAD PHARMACY MEDICINES
  ----------------------------------------- */

  const loadPharmacyMedicines = () => {
    try {
      const saved = localStorage.getItem(PHARMACY_MEDICINE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];

      const validMedicines = Array.isArray(parsed)
        ? parsed.filter(
          (medicine) =>
            medicine &&
            typeof medicine.name === "string" &&
            medicine.name.trim() !== ""
        )
        : [];

      setAvailableMedicines(validMedicines);
    } catch (error) {
      console.error("Unable to load Pharmacy medicines:", error);
      setAvailableMedicines([]);
    }
  };

  /* -----------------------------------------
     LOAD PRESCRIPTIONS AND PATIENTS
  ----------------------------------------- */

  const loadData = () => {
    try {
      const savedPrescriptions =
        getSavedData(PRESCRIPTION_KEY) || [];

      setPrescriptions(
        Array.isArray(savedPrescriptions)
          ? savedPrescriptions
          : []
      );
    } catch (error) {
      console.error("Unable to load prescriptions:", error);
      setPrescriptions([]);
    }

    const patientMap = new Map();

    // Load registered patients
    try {
      const registered = JSON.parse(
        localStorage.getItem(PATIENT_KEY) || "[]"
      );

      (Array.isArray(registered) ? registered : []).forEach(
        (rawPatient, index) => {
          const patient = normalizePatient(rawPatient);

          if (!patient.patientName && !patient.patientId) return;

          let matchedKey = null;

          for (const [key, existing] of patientMap.entries()) {
            if (isSamePatient(existing, patient)) {
              matchedKey = key;
              break;
            }
          }

          if (matchedKey !== null) {
            patientMap.set(
              matchedKey,
              mergePatient(patientMap.get(matchedKey), patient)
            );
          } else {
            patientMap.set(
              getPatientKey(patient, index),
              patient
            );
          }
        }
      );
    } catch (error) {
      console.error("Unable to load registered patients:", error);
    }

    // Load Reception appointment patients
    try {
      const savedAppointments = getAppointments();

      const appointments = Array.isArray(savedAppointments)
        ? savedAppointments
        : [];

      appointments.forEach((appointment, index) => {
        const rawPatient = appointment.patient;

        const patient = normalizePatient({
          ...appointment,

          patientName:
            appointment.patientName ||
            (typeof rawPatient === "string" ? rawPatient : "") ||
            rawPatient?.name ||
            rawPatient?.patientName ||
            appointment.name ||
            "",

          patientId:
            appointment.patientId ||
            appointment.patient_id ||
            rawPatient?.patientId ||
            rawPatient?.id ||
            "",

          phone:
            appointment.phone ||
            appointment.mobile ||
            appointment.patientPhone ||
            rawPatient?.phone ||
            rawPatient?.mobile ||
            ""
        });

        if (!patient.patientName && !patient.patientId) return;

        let matchedKey = null;

        for (const [key, existing] of patientMap.entries()) {
          if (isSamePatient(existing, patient)) {
            matchedKey = key;
            break;
          }
        }

        if (matchedKey !== null) {
          patientMap.set(
            matchedKey,
            mergePatient(patientMap.get(matchedKey), patient)
          );
        } else {
          patientMap.set(
            getPatientKey(patient, index),
            patient
          );
        }
      });
    } catch (error) {
      console.error("Unable to load appointment patients:", error);
    }

    const result = Array.from(patientMap.values()).sort(
      (a, b) =>
        (a.patientName || "").localeCompare(b.patientName || "")
    );

    setPatients(result);
  };

  /* -----------------------------------------
     INITIAL LOAD AND EVENT LISTENERS
  ----------------------------------------- */

  useEffect(() => {
    loadData();
    loadPharmacyMedicines();

    const handleGeneralUpdate = () => loadData();
    const handleMedicineUpdate = () => loadPharmacyMedicines();

    window.addEventListener("doctor-data-updated", handleGeneralUpdate);
    window.addEventListener("appointments-updated", handleGeneralUpdate);
    window.addEventListener("patients-updated", handleGeneralUpdate);
    window.addEventListener("hospital-data-updated", handleGeneralUpdate);
    window.addEventListener("prescriptions-updated", handleGeneralUpdate);

    window.addEventListener(
      "pharmacy-medicines-updated",
      handleMedicineUpdate
    );

    window.addEventListener("storage", handleGeneralUpdate);
    window.addEventListener("storage", handleMedicineUpdate);

    window.addEventListener("focus", handleGeneralUpdate);
    window.addEventListener("focus", handleMedicineUpdate);

    return () => {
      window.removeEventListener("doctor-data-updated", handleGeneralUpdate);
      window.removeEventListener("appointments-updated", handleGeneralUpdate);
      window.removeEventListener("patients-updated", handleGeneralUpdate);
      window.removeEventListener("hospital-data-updated", handleGeneralUpdate);
      window.removeEventListener("prescriptions-updated", handleGeneralUpdate);

      window.removeEventListener(
        "pharmacy-medicines-updated",
        handleMedicineUpdate
      );

      window.removeEventListener("storage", handleGeneralUpdate);
      window.removeEventListener("storage", handleMedicineUpdate);

      window.removeEventListener("focus", handleGeneralUpdate);
      window.removeEventListener("focus", handleMedicineUpdate);
    };
  }, []);

  /* -----------------------------------------
     SAVE PRESCRIPTIONS
  ----------------------------------------- */

  const updatePrescriptionStorage = (updatedPrescriptions) => {
    setPrescriptions(updatedPrescriptions);

    saveData(PRESCRIPTION_KEY, updatedPrescriptions);

    window.dispatchEvent(new Event("prescriptions-updated"));
    window.dispatchEvent(new Event("doctor-data-updated"));
  };

  /* -----------------------------------------
     PATIENT SEARCH
  ----------------------------------------- */

  const filteredPatients = useMemo(() => {
    const search = patientSearch.trim().toLowerCase();

    if (!search) return patients;

    return patients.filter((patient) =>
      (patient.patientName || "").toLowerCase().includes(search) ||
      (patient.patientId || "").toLowerCase().includes(search) ||
      (patient.phone || "").toLowerCase().includes(search)
    );
  }, [patients, patientSearch]);

  const selectPatient = (patient) => {
    setForm((previous) => ({
      ...previous,
      patientName: patient.patientName,
      patientId: patient.patientId
    }));

    setPatientSearch(patient.patientName);
    setShowPatientDropdown(false);
  };

  const handlePatientSearch = (event) => {
    const value = event.target.value;

    setPatientSearch(value);
    setShowPatientDropdown(true);

    setForm((previous) => ({
      ...previous,
      patientName: "",
      patientId: ""
    }));
  };

  /* -----------------------------------------
     FORM HANDLERS
  ----------------------------------------- */

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleMedicineChange = (index, event) => {
    const { name, value } = event.target;

    setForm((previous) => {
      const medicines = [...previous.medicines];

      medicines[index] = {
        ...medicines[index],
        [name]: value
      };

      return {
        ...previous,
        medicines
      };
    });
  };

  const addMedicine = () => {
    loadPharmacyMedicines();

    setForm((previous) => ({
      ...previous,
      medicines: [
        ...previous.medicines,
        { ...emptyMedicine }
      ]
    }));
  };

  const removeMedicine = (index) => {
    setForm((previous) => ({
      ...previous,
      medicines:
        previous.medicines.length > 1
          ? previous.medicines.filter((_, i) => i !== index)
          : [{ ...emptyMedicine }]
    }));
  };

  /* -----------------------------------------
     OPEN ADD MODAL
  ----------------------------------------- */

  const openAddModal = () => {
    loadPharmacyMedicines();

    setEditingId(null);

    setForm({
      ...emptyForm,
      prescriptionDate: getToday(),
      medicines: [{ ...emptyMedicine }]
    });

    setPatientSearch("");
    setShowPatientDropdown(false);
    setShowModal(true);
  };

  /* -----------------------------------------
     OPEN EDIT MODAL
  ----------------------------------------- */

  const openEditModal = (prescription) => {
    loadPharmacyMedicines();

    setEditingId(prescription.id);

    const patientName = prescription.patientName || "";

    setForm({
      patientName,
      patientId: prescription.patientId || "",
      prescriptionDate:
        normalizeDate(prescription.prescriptionDate) || getToday(),
      diagnosis: prescription.diagnosis || "",

      medicines:
        Array.isArray(prescription.medicines) &&
          prescription.medicines.length > 0
          ? prescription.medicines.map((medicine) => ({
            ...emptyMedicine,
            ...medicine,
            name:
              medicine.name ||
              medicine.medicineName ||
              ""
          }))
          : [{ ...emptyMedicine }],

      notes: prescription.notes || ""
    });

    setPatientSearch(patientName);
    setShowPatientDropdown(false);
    setShowModal(true);
  };

  /* -----------------------------------------
     CLOSE MODAL
  ----------------------------------------- */

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setShowPatientDropdown(false);
  };

  /* -----------------------------------------
     SUBMIT PRESCRIPTION
  ----------------------------------------- */

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!form.patientName.trim() || !form.patientId.trim()) {
      alert("Please select a patient with a valid Patient ID.");
      return;
    }

    if (!form.prescriptionDate) {
      alert("Please select a prescription date.");
      return;
    }

    if (!form.diagnosis.trim()) {
      alert("Please enter a diagnosis.");
      return;
    }

    const validMedicines = form.medicines
      .filter((medicine) => medicine.name?.trim())
      .map((medicine) => ({
        ...medicine,
        name: medicine.name.trim(),
        medicineName: medicine.name.trim()
      }));

    if (validMedicines.length === 0) {
      alert("Please select at least one medicine.");
      return;
    }

    const prescriptionData = {
      ...form,
      id: editingId || `PRE-${Date.now()}`,
      prescriptionDate: normalizeDate(form.prescriptionDate),
      patientName: form.patientName.trim(),
      patientId: form.patientId.trim(),
      diagnosis: form.diagnosis.trim(),
      medicines: validMedicines,
      notes: form.notes.trim()
    };

    const updatedPrescriptions = editingId
      ? prescriptions.map((item) =>
        item.id === editingId
          ? prescriptionData
          : item
      )
      : [prescriptionData, ...prescriptions];

    updatePrescriptionStorage(updatedPrescriptions);
    closeModal();
  };

  /* -----------------------------------------
     DELETE PRESCRIPTION
  ----------------------------------------- */

  const deletePrescription = (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this prescription?"
    );

    if (!confirmDelete) return;

    const updatedPrescriptions = prescriptions.filter(
      (item) => item.id !== id
    );

    updatePrescriptionStorage(updatedPrescriptions);

    if (viewPrescription?.id === id) {
      setViewPrescription(null);
    }
  };

  /* -----------------------------------------
     PRINT PRESCRIPTION
  ----------------------------------------- */

  const printPrescription = (item) => {
    const escapeHTML = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (character) => {
        const entities = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;"
        };

        return entities[character];
      });

    const medicineRows = (item.medicines || [])
      .map(
        (medicine, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(medicine.name || medicine.medicineName)}</td>
            <td>${escapeHTML(medicine.dosage)}</td>
            <td>${escapeHTML(medicine.frequency)}</td>
            <td>${escapeHTML(medicine.duration)}</td>
            <td>${escapeHTML(medicine.quantity)}</td>
            <td>${escapeHTML(medicine.instructions)}</td>
          </tr>
        `
      )
      .join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("Please allow pop-ups to print the prescription.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Prescription - ${escapeHTML(item.patientName)}</title>

          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 35px;
              color: #222;
            }

            h1 {
              text-align: center;
              margin-bottom: 5px;
            }

            .subtitle {
              text-align: center;
              color: #666;
              margin-bottom: 30px;
            }

            .info {
              margin: 12px 0;
              font-size: 14px;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
            }

            th, td {
              border: 1px solid #ccc;
              padding: 10px;
              text-align: left;
              font-size: 12px;
            }

            th {
              background: #f1f3f8;
            }

            .section {
              margin-top: 25px;
            }

            .signature {
              margin-top: 70px;
              text-align: right;
            }

            @media print {
              body {
                padding: 15px;
              }
            }
          </style>
        </head>

        <body>
          <h1>Hospital Prescription</h1>
          <div class="subtitle">Medical Prescription</div>

          <div class="info">
            <strong>Patient Name:</strong>
            ${escapeHTML(item.patientName)}
          </div>

          <div class="info">
            <strong>Patient ID:</strong>
            ${escapeHTML(item.patientId || "Unavailable")}
          </div>

          <div class="info">
            <strong>Date:</strong>
            ${escapeHTML(formatDate(item.prescriptionDate))}
          </div>

          <div class="section">
            <strong>Diagnosis:</strong>
            <p>${escapeHTML(item.diagnosis)}</p>
          </div>

          <div class="section">
            <h3>Medicines</h3>

            <table>
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Medicine</th>
                  <th>Dosage</th>
                  <th>Frequency</th>
                  <th>Duration</th>
                  <th>Quantity</th>
                  <th>Instructions</th>
                </tr>
              </thead>

              <tbody>
                ${medicineRows}
              </tbody>
            </table>
          </div>

          ${item.notes
        ? `
                <div class="section">
                  <strong>Additional Notes:</strong>
                  <p>${escapeHTML(item.notes)}</p>
                </div>
              `
        : ""
      }

          <div class="signature">
            _______________________<br />
            Doctor Signature
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          <\/script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  /* -----------------------------------------
     DATE FILTER
  ----------------------------------------- */

  const dateFilteredPrescriptions = useMemo(() => {
    return prescriptions.filter((item) => {
      const prescriptionDate = getPrescriptionDate(item);
      const prescriptionDay = getWeekday(prescriptionDate);

      const matchesDate =
        !selectedDate ||
        prescriptionDate === selectedDate;

      const matchesDay =
        !selectedDay ||
        prescriptionDay === selectedDay;

      return matchesDate && matchesDay;
    });
  }, [prescriptions, selectedDate, selectedDay]);

  /* -----------------------------------------
     SEARCH FILTER
  ----------------------------------------- */

  const filteredPrescriptions = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return dateFilteredPrescriptions;

    return dateFilteredPrescriptions.filter((item) => {
      const medicineNames = (item.medicines || [])
        .map((medicine) =>
          medicine.name || medicine.medicineName || ""
        )
        .join(" ")
        .toLowerCase();

      return (
        (item.patientName || "").toLowerCase().includes(search) ||
        (item.patientId || "").toLowerCase().includes(search) ||
        (item.diagnosis || "").toLowerCase().includes(search) ||
        String(item.id || "").toLowerCase().includes(search) ||
        medicineNames.includes(search)
      );
    });
  }, [dateFilteredPrescriptions, searchTerm]);

  /* -----------------------------------------
     DASHBOARD STATISTICS
  ----------------------------------------- */

  const todayCount = prescriptions.filter(
    (item) => getPrescriptionDate(item) === getToday()
  ).length;

  const totalMedicines = dateFilteredPrescriptions.reduce(
    (total, item) =>
      total +
      (Array.isArray(item.medicines)
        ? item.medicines.length
        : 0),
    0
  );

  const selectedDateLabel = selectedDate
    ? formatDate(selectedDate)
    : "All Dates";

  /* -----------------------------------------
     FILTER ACTIONS
  ----------------------------------------- */

  const showToday = () => {
    setSelectedDate(getToday());
    setSelectedDay("");
  };

  const showAllDates = () => {
    setSelectedDate("");
    setSelectedDay("");
  };

  const clearFilters = () => {
    showToday();
    setSearchTerm("");
  };

  /* -----------------------------------------
     JSX
  ----------------------------------------- */

  return (
    <div className="prescription-page">

      {/* PAGE HEADER */}
      <div className="prescription-header">
        <div>
          <h2>Prescriptions</h2>
          <p>Manage patient prescriptions and medicines</p>
        </div>

        <button
          type="button"
          className="prescription-primary-btn"
          onClick={openAddModal}
        >
          <Plus size={18} />
          Add Prescription
        </button>
      </div>

      {/* STATISTICS */}
      <div className="prescription-stats">

        <div className="prescription-stat-card">
          <div className="prescription-stat-icon">
            <ClipboardList size={22} />
          </div>

          <div>
            <span>
              {selectedDate || selectedDay
                ? "Filtered Prescriptions"
                : "Total Prescriptions"}
            </span>
            <h3>{dateFilteredPrescriptions.length}</h3>
          </div>
        </div>

        <div className="prescription-stat-card">
          <div className="prescription-stat-icon">
            <CalendarDays size={22} />
          </div>

          <div>
            <span>Today's Prescriptions</span>
            <h3>{todayCount}</h3>
          </div>
        </div>

        <div className="prescription-stat-card">
          <div className="prescription-stat-icon">
            <Pill size={22} />
          </div>

          <div>
            <span>Medicine Entries</span>
            <h3>{totalMedicines}</h3>
          </div>
        </div>

        <div className="prescription-stat-card">
          <div className="prescription-stat-icon">
            <UserRound size={22} />
          </div>

          <div>
            <span>Available Patients</span>
            <h3>{patients.length}</h3>
          </div>
        </div>

      </div>

      {/* PRESCRIPTION HISTORY */}
      <div className="prescription-content">

        <div className="prescription-section-header">
          <div>
            <h3>Prescription History</h3>

            <p>
              {selectedDate
                ? `Prescriptions for ${selectedDateLabel}`
                : selectedDay
                  ? `Prescriptions on ${selectedDay}`
                  : "All prescription records"}
            </p>
          </div>

          <div className="prescription-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search patient, ID, diagnosis or medicine..."
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
            />
          </div>
        </div>

        {/* DATE AND DAY FILTERS */}
        <div className="prescription-date-toolbar">

          <div className="prescription-date-input">
            <CalendarDays size={17} />

            <input
              type="date"
              value={selectedDate}
              onChange={(event) =>
                setSelectedDate(event.target.value)
              }
              aria-label="Filter prescriptions by date"
              title="Filter prescriptions by date"
            />
          </div>

          <select
            value={selectedDay}
            onChange={(event) =>
              setSelectedDay(event.target.value)
            }
            aria-label="Filter prescriptions by weekday"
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
            className="prescription-filter-btn"
            onClick={showToday}
          >
            Today
          </button>

          <button
            type="button"
            className="prescription-filter-btn"
            onClick={showAllDates}
          >
            All Dates
          </button>

          <button
            type="button"
            className="prescription-filter-btn"
            onClick={clearFilters}
          >
            Clear
          </button>

        </div>

        {/* FILTER INFORMATION */}
        <div className="prescription-filter-info">
          <span>
            <CalendarDays size={15} />
            {selectedDate
              ? `Selected Date: ${selectedDateLabel}`
              : "Showing all dates"}
          </span>

          {selectedDay && (
            <span>Weekday: {selectedDay}</span>
          )}

          <span>
            {dateFilteredPrescriptions.length} prescriptions
          </span>
        </div>

        {/* PRESCRIPTION TABLE */}
        <div className="prescription-table-wrapper">
          <table className="prescription-table">

            <thead>
              <tr>
                <th>Prescription ID</th>
                <th>Patient Name</th>
                <th>Patient ID</th>
                <th>Date</th>
                <th>Diagnosis</th>
                <th>Medicines</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredPrescriptions.length > 0 ? (
                filteredPrescriptions.map((item, index) => (
                  <tr key={item.id || index}>

                    <td>{item.id || "-"}</td>

                    <td>
                      <div className="prescription-patient-cell">
                        <UserRound size={17} />
                        {item.patientName || "-"}
                      </div>
                    </td>

                    <td>{item.patientId || "Unavailable"}</td>

                    <td>{formatDate(getPrescriptionDate(item))}</td>

                    <td>{item.diagnosis || "-"}</td>

                    <td>
                      <span className="prescription-count">
                        {item.medicines?.length || 0} medicines
                      </span>
                    </td>

                    <td>
                      <div className="prescription-actions">

                        <button
                          type="button"
                          title="View"
                          onClick={() => setViewPrescription(item)}
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          type="button"
                          title="Edit"
                          onClick={() => openEditModal(item)}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          title="Print"
                          onClick={() => printPrescription(item)}
                        >
                          <Printer size={17} />
                        </button>

                        <button
                          type="button"
                          title="Delete"
                          onClick={() => deletePrescription(item.id)}
                        >
                          <Trash2 size={17} />
                        </button>

                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="prescription-empty">
                    <FileText size={30} />

                    <p>
                      {searchTerm
                        ? "No prescriptions match your search and selected filters."
                        : selectedDate
                          ? `No prescriptions found for ${selectedDateLabel}.`
                          : selectedDay
                            ? `No prescriptions found on ${selectedDay}.`
                            : "No prescriptions found."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>
      </div>

      {/* ADD / EDIT MODAL */}
      {showModal && (
        <div className="prescription-overlay">

          <div className="prescription-modal">

            <div className="prescription-modal-header">
              <div>
                <h3>
                  {editingId
                    ? "Edit Prescription"
                    : "Add Prescription"}
                </h3>

                <p>Enter patient and prescription details</p>
              </div>

              <button
                type="button"
                onClick={closeModal}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <div className="prescription-form-grid">

                {/* PATIENT NAME */}
                <div className="prescription-field prescription-patient-field">

                  <label htmlFor="prescription-patient-search">
                    Patient Name *
                  </label>

                  <div className="prescription-patient-search">

                    <div className="prescription-patient-input">
                      <Search size={17} />

                      <input
                        id="prescription-patient-search"
                        type="text"
                        value={patientSearch}
                        onChange={handlePatientSearch}
                        onFocus={() =>
                          setShowPatientDropdown(true)
                        }
                        placeholder="Search patient name..."
                        autoComplete="off"
                        required
                      />

                      <ChevronDown size={16} />
                    </div>

                    {showPatientDropdown && (
                      <div className="prescription-patient-dropdown">

                        {filteredPatients.length > 0 ? (
                          filteredPatients.map((patient, index) => (
                            <button
                              type="button"
                              key={
                                patient.patientId ||
                                patient.phone ||
                                `${patient.patientName}-${index}`
                              }
                              className="prescription-patient-option"
                              onClick={() => selectPatient(patient)}
                            >
                              <span className="prescription-patient-option-name">
                                <UserRound size={16} />
                                {patient.patientName}
                              </span>

                              <small>
                                {patient.patientId ||
                                  "Patient ID unavailable"}
                              </small>
                            </button>
                          ))
                        ) : (
                          <div className="prescription-patient-empty">
                            No registered patients or appointments found.
                          </div>
                        )}

                      </div>
                    )}
                  </div>
                </div>

                {/* PATIENT ID */}
                <div className="prescription-field">
                  <label>Patient ID *</label>

                  <input
                    type="text"
                    name="patientId"
                    value={form.patientId}
                    placeholder="Automatically filled"
                    readOnly
                    required
                  />
                </div>

                {/* DATE */}
                <div className="prescription-field">
                  <label>Prescription Date *</label>

                  <input
                    type="date"
                    name="prescriptionDate"
                    value={form.prescriptionDate}
                    onChange={handleChange}
                    required
                  />
                </div>

                {/* DIAGNOSIS */}
                <div className="prescription-field">
                  <label>Diagnosis *</label>

                  <input
                    type="text"
                    name="diagnosis"
                    value={form.diagnosis}
                    onChange={handleChange}
                    placeholder="Enter diagnosis"
                    required
                  />
                </div>

              </div>

              {/* MEDICINE SECTION */}
              <div className="prescription-medicine-section">

                <div className="prescription-medicine-header">

                  <div>
                    <h4>
                      <Pill size={18} />
                      Medicine Details
                    </h4>

                    <p>Add prescribed medicines</p>

                    <small className="medicine-inventory-count">
                      {availableMedicines.length} medicines available in Pharmacy
                    </small>
                  </div>

                  <button
                    type="button"
                    className="prescription-add-medicine-btn"
                    onClick={addMedicine}
                  >
                    <Plus size={16} />
                    Add Medicine
                  </button>

                </div>

                {form.medicines.map((medicine, index) => (
                  <div
                    className="prescription-medicine-row"
                    key={index}
                  >

                    {/* MEDICINE NAME */}
                    <div className="prescription-field">

                      <label>Medicine Name *</label>

                      <select
                        name="name"
                        value={medicine.name || ""}
                        onChange={(event) =>
                          handleMedicineChange(index, event)
                        }
                        required
                      >
                        <option value="">
                          Select Pharmacy Medicine
                        </option>

                        {availableMedicines.map(
                          (item, medicineIndex) => (
                            <option
                              key={item.id || medicineIndex}
                              value={item.name}
                              disabled={
                                Number(item.stock) <= 0 &&
                                item.stock !== undefined
                              }
                            >
                              {item.name} (Stock: {item.stock ?? "N/A"})
                            </option>
                          )
                        )}

                        {/* Keep a previously selected medicine available
                            even if it was removed from current inventory. */}
                        {medicine.name &&
                          !availableMedicines.some(
                            (item) => item.name === medicine.name
                          ) && (
                            <option value={medicine.name}>
                              {medicine.name} (Not in current inventory)
                            </option>
                          )}

                      </select>

                      {availableMedicines.length === 0 && (
                        <small className="medicine-inventory-warning">
                          No medicines found in Pharmacy inventory.
                        </small>
                      )}

                    </div>

                    {/* DOSAGE */}
                    <div className="prescription-field">
                      <label>Dosage</label>

                      <input
                        type="text"
                        name="dosage"
                        value={medicine.dosage}
                        onChange={(event) =>
                          handleMedicineChange(index, event)
                        }
                        placeholder="e.g. 500 mg"
                      />
                    </div>

                    {/* FREQUENCY */}
                    <div className="prescription-field">
                      <label>Frequency</label>

                      <input
                        type="text"
                        name="frequency"
                        value={medicine.frequency}
                        onChange={(event) =>
                          handleMedicineChange(index, event)
                        }
                        placeholder="e.g. 1-0-1"
                      />
                    </div>

                    {/* DURATION */}
                    <div className="prescription-field">
                      <label>Duration</label>

                      <input
                        type="text"
                        name="duration"
                        value={medicine.duration}
                        onChange={(event) =>
                          handleMedicineChange(index, event)
                        }
                        placeholder="e.g. 5 days"
                      />
                    </div>

                    {/* QUANTITY */}
                    <div className="prescription-field">
                      <label>Quantity</label>

                      <input
                        type="number"
                        min="0"
                        name="quantity"
                        value={medicine.quantity}
                        onChange={(event) =>
                          handleMedicineChange(index, event)
                        }
                        placeholder="Qty"
                      />
                    </div>

                    {/* INSTRUCTIONS */}
                    <div className="prescription-field">
                      <label>Instructions</label>

                      <input
                        type="text"
                        name="instructions"
                        value={medicine.instructions}
                        onChange={(event) =>
                          handleMedicineChange(index, event)
                        }
                        placeholder="e.g. After food"
                      />
                    </div>

                    {/* REMOVE */}
                    <button
                      type="button"
                      className="prescription-remove-medicine"
                      title="Remove medicine"
                      onClick={() => removeMedicine(index)}
                    >
                      <Trash2 size={17} />
                    </button>

                  </div>
                ))}

                {availableMedicines.length === 0 && (
                  <div className="medicine-inventory-empty">
                    Pharmacy inventory is empty or could not be loaded.
                    Please check that the Pharmacy and Doctor dashboards
                    use the same browser origin.
                  </div>
                )}

              </div>

              {/* NOTES */}
              <div className="prescription-field prescription-notes">

                <label>Additional Notes</label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Enter additional instructions..."
                  rows="3"
                />

              </div>

              {/* FORM ACTIONS */}
              <div className="prescription-form-actions">

                <button
                  type="button"
                  className="prescription-cancel-btn"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="prescription-primary-btn"
                >
                  {editingId
                    ? "Update Prescription"
                    : "Save Prescription"}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

      {/* VIEW PRESCRIPTION MODAL */}
      {viewPrescription && (
        <div
          className="prescription-overlay"
          onClick={() => setViewPrescription(null)}
        >

          <div
            className="prescription-modal prescription-view-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="prescription-modal-header">

              <div>
                <h3>Prescription Details</h3>
                <p>{viewPrescription.id}</p>
              </div>

              <button
                type="button"
                onClick={() => setViewPrescription(null)}
              >
                <X size={21} />
              </button>

            </div>

            <div className="prescription-view-details">

              <div>
                <span>Patient Name</span>
                <strong>{viewPrescription.patientName}</strong>
              </div>

              <div>
                <span>Patient ID</span>
                <strong>
                  {viewPrescription.patientId || "Unavailable"}
                </strong>
              </div>

              <div>
                <span>Prescription Date</span>
                <strong>
                  {formatDate(viewPrescription.prescriptionDate)}
                </strong>
              </div>

              <div>
                <span>Diagnosis</span>
                <strong>{viewPrescription.diagnosis}</strong>
              </div>

            </div>

            <div className="prescription-view-medicines">

              <h4>
                <Pill size={18} />
                Prescribed Medicines
              </h4>

              <div className="prescription-table-wrapper">

                <table className="prescription-table">

                  <thead>
                    <tr>
                      <th>Medicine</th>
                      <th>Dosage</th>
                      <th>Frequency</th>
                      <th>Duration</th>
                      <th>Quantity</th>
                      <th>Instructions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(viewPrescription.medicines || []).map(
                      (medicine, index) => (
                        <tr key={index}>
                          <td>
                            {medicine.name || medicine.medicineName}
                          </td>
                          <td>{medicine.dosage || "-"}</td>
                          <td>{medicine.frequency || "-"}</td>
                          <td>{medicine.duration || "-"}</td>
                          <td>{medicine.quantity || "-"}</td>
                          <td>{medicine.instructions || "-"}</td>
                        </tr>
                      )
                    )}
                  </tbody>

                </table>
              </div>
            </div>

            {viewPrescription.notes && (
              <div className="prescription-view-notes">
                <h4>Additional Notes</h4>
                <p>{viewPrescription.notes}</p>
              </div>
            )}

            <div className="prescription-form-actions">

              <button
                type="button"
                className="prescription-cancel-btn"
                onClick={() => setViewPrescription(null)}
              >
                Close
              </button>

              <button
                type="button"
                className="prescription-primary-btn"
                onClick={() => printPrescription(viewPrescription)}
              >
                <Printer size={17} />
                Print Prescription
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Prescriptions;

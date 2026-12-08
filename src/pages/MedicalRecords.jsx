
import React, { useEffect, useMemo, useState } from "react";

import { getSavedData, saveData } from "../utils/storage";
import { getAppointments } from "../utils/appointmentStorage";

import {
  FileText,
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  X,
  ClipboardList,
  CalendarDays,
  UserRound,
  Activity,
  ChevronDown,
  FlaskConical,
  Scan,
  FileCheck,
  Clock,
  CheckCircle
} from "lucide-react";

import "./MedicalRecords.css";

/* =========================================================
   STORAGE KEYS
========================================================= */

const MEDICAL_RECORD_KEY = "doctorMedicalRecords";
const PATIENT_KEY = "hospitalPatients";
const LAB_RESULT_KEY = "labTestResults";
const RADIOLOGY_RESULT_KEY = "radiologyTestResults";
const RADIOLOGY_CENTRE_KEY = "radiologyReportCentre";
const PRESCRIPTION_KEY = "doctorPrescriptions";
const PHARMACY_MEDICINE_KEY = "pharmacyMedicines";
const DIAGNOSTIC_BILLING_KEY = "doctorDiagnosticBillingRequests";

/* =========================================================
   OPTIONS
========================================================= */

const LAB_OPTIONS = [
  "Complete Blood Count (CBC)",
  "Blood Sugar",
  "Lipid Profile",
  "Thyroid Function Test",
  "Liver Function Test",
  "Kidney Function Test",
  "Urine Test",
  "Hemoglobin"
];

const RADIOLOGY_OPTIONS = [
  "Chest X-Ray",
  "CT Scan",
  "MRI",
  "Ultrasound",
  "ECG",
  "Echocardiogram",
  "Mammography"
];

const BASIC_SYMPTOM_OPTIONS = [
  {
    category: "General",
    symptoms: [
      "Fever",
      "Fatigue",
      "Weakness",
      "Body Pain",
      "Chills",
      "Loss of Appetite"
    ]
  },
  {
    category: "Head and ENT",
    symptoms: [
      "Headache",
      "Dizziness",
      "Sore Throat",
      "Runny Nose",
      "Nasal Congestion",
      "Sneezing",
      "Ear Pain"
    ]
  },
  {
    category: "Respiratory",
    symptoms: [
      "Cough",
      "Dry Cough",
      "Shortness of Breath",
      "Wheezing",
      "Chest Discomfort"
    ]
  },
  {
    category: "Digestive",
    symptoms: [
      "Abdominal Pain",
      "Nausea",
      "Vomiting",
      "Diarrhea",
      "Constipation",
      "Bloating",
      "Acidity"
    ]
  },
  {
    category: "Musculoskeletal",
    symptoms: [
      "Back Pain",
      "Joint Pain",
      "Muscle Pain",
      "Neck Pain",
      "Swelling"
    ]
  },
  {
    category: "Skin and Other",
    symptoms: [
      "Skin Rash",
      "Itching",
      "Excessive Sweating",
      "Frequent Urination",
      "Burning Urination"
    ]
  }
];

const ALL_BASIC_SYMPTOMS = BASIC_SYMPTOM_OPTIONS.flatMap(
  (group) => group.symptoms
);

/* =========================================================
   DATE HELPERS
========================================================= */

// Uses the computer's local date, avoiding UTC date shifts.
const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Supports:
// YYYY-MM-DD
// YYYY-MM-DDTHH:mm:ss
// DD-MM-YYYY
// DD/MM/YYYY
// DD.MM.YYYY
const normalizeRecordDate = (value) => {
  if (!value) return "";

  const text = String(value).trim();

  if (!text) return "";

  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const localMatch = text.match(
    /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/
  );

  if (localMatch) {
    const day = String(localMatch[1]).padStart(2, "0");
    const month = String(localMatch[2]).padStart(2, "0");
    const year = localMatch[3];

    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(text);

  if (Number.isNaN(parsed.getTime())) return "";

  return getLocalDateKey(parsed);
};

const formatDate = (value) => {
  if (!value) return "-";

  const normalized = normalizeRecordDate(value);

  if (!normalized) return String(value);

  const [year, month, day] = normalized.split("-");

  const parsed = new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  );

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

/* =========================================================
   GENERAL HELPERS
========================================================= */

const readStorage = (key, fallback) => {
  try {
    const data = localStorage.getItem(key);

    if (!data) return fallback;

    return JSON.parse(data);
  } catch (error) {
    console.error(`Unable to read ${key}:`, error);
    return fallback;
  }
};

const getNestedPatient = (patient) => {
  return (
    patient?.patientDetails ||
    patient?.patientInfo ||
    patient?.personalDetails ||
    patient?.patient ||
    {}
  );
};

const getPatientName = (patient) => {
  const nested = getNestedPatient(patient);

  return String(
    patient?.patientName ||
    patient?.name ||
    patient?.fullName ||
    nested?.patientName ||
    nested?.name ||
    nested?.fullName ||
    (typeof patient?.patient === "string" ? patient.patient : "") ||
    ""
  ).trim();
};

const getPatientId = (patient) => {
  const nested = getNestedPatient(patient);

  return String(
    patient?.patientId ||
    patient?.id ||
    nested?.patientId ||
    nested?.id ||
    ""
  ).trim();
};

const getPatientPhone = (patient) => {
  const nested = getNestedPatient(patient);

  return String(
    patient?.phone ||
    patient?.patientPhone ||
    patient?.mobile ||
    nested?.phone ||
    nested?.mobile ||
    ""
  ).trim();
};

const getPatientDetails = (patient) => {
  const nested = getNestedPatient(patient);

  return {
    patientId: getPatientId(patient),
    name: getPatientName(patient),
    phone: getPatientPhone(patient),
    age: patient?.age || nested?.age || "",
    gender: patient?.gender || nested?.gender || "",
    email: patient?.email || nested?.email || "",
    address: patient?.address || nested?.address || "",
    bloodGroup:
      patient?.bloodGroup ||
      patient?.blood_group ||
      patient?.bloodType ||
      nested?.bloodGroup ||
      nested?.blood_group ||
      nested?.bloodType ||
      ""
  };
};

const normalizeBasicSymptoms = (value) => {
  let items = [];

  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === "string") {
    const trimmed = value.trim();

    if (!trimmed) return [];

    try {
      const parsed = JSON.parse(trimmed);
      items = Array.isArray(parsed)
        ? parsed
        : trimmed.split(/[;,\n]/);
    } catch {
      items = trimmed.split(/[;,\n]/);
    }
  }

  const validSymptoms = new Map(
    ALL_BASIC_SYMPTOMS.map((symptom) => [
      symptom.toLowerCase(),
      symptom
    ])
  );

  const seen = new Set();

  return items
    .map((item) => {
      if (typeof item === "string") return item.trim();

      return String(
        item?.symptom ||
        item?.name ||
        item?.label ||
        ""
      ).trim();
    })
    .map((item) => validSymptoms.get(item.toLowerCase()))
    .filter((item) => {
      if (!item) return false;

      const key = item.toLowerCase();

      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    });
};

const getAdditionalSymptoms = (record) => {
  const savedSymptoms = String(record?.symptoms || "")
    .split(/[;,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

  const savedBasicSymptoms = normalizeBasicSymptoms(
    record?.basicSymptoms
  );

  const basicSymptoms = savedBasicSymptoms.length
    ? savedBasicSymptoms
    : normalizeBasicSymptoms(savedSymptoms);

  return savedSymptoms
    .filter(
      (symptom) =>
        !basicSymptoms.some(
          (basic) => basic.toLowerCase() === symptom.toLowerCase()
        )
    )
    .join("; ");
};

const getMedicineName = (medicine) =>
  String(
    medicine?.name ||
    medicine?.medicineName ||
    medicine?.medicationName ||
    medicine?.title ||
    ""
  ).trim();

const normalizeRequests = (requests) => {
  if (!requests) return [];

  if (Array.isArray(requests)) {
    return requests
      .map((item) =>
        typeof item === "string"
          ? item.trim()
          : item?.testName || item?.name || item?.test || ""
      )
      .filter(Boolean);
  }

  if (typeof requests === "string") {
    return requests
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

const getRadiologyScanName = (scan) => {
  if (typeof scan === "string") return scan.trim();

  return String(
    scan?.scanName ||
    scan?.testName ||
    scan?.name ||
    scan?.test ||
    scan?.scanType ||
    ""
  ).trim();
};

const normalizeRadiologyRequestNames = (requests) => {
  if (!requests) return [];

  const items = Array.isArray(requests)
    ? requests
    : typeof requests === "string"
      ? requests.split(/[,\n]/)
      : [];

  return items.map(getRadiologyScanName).filter(Boolean);
};

// Keep this exact ID format for Lab dashboard compatibility.
const createRequestId = (record, recordIndex, testIndex, testName) => {
  return `${record.id ?? recordIndex}-${testIndex}-${testName}`;
};

const emptyForm = {
  patientName: "",
  patientId: "",
  age: "",
  email: "",
  phone: "",
  gender: "",
  address: "",
  bloodGroup: "",
  doctorName: "",
  recordDate: getLocalDateKey(),
  followUpDate: "",
  diagnosis: "",
  symptoms: "",
  basicSymptoms: [],
  treatment: "",
  medications: "",
  prescriptions: [],
  labRequests: [],
  radiologyRequests: [],
  notes: ""
};

/* =========================================================
   PRESCRIPTION SYNCHRONIZATION
========================================================= */

function syncDoctorPrescriptions(medicalRecords) {
  try {
    const saved = localStorage.getItem(PRESCRIPTION_KEY);
    const existingPrescriptions = saved ? JSON.parse(saved) : [];

    const existingMap = new Map(
      (Array.isArray(existingPrescriptions)
        ? existingPrescriptions
        : []
      ).map((item) => [String(item.id), item])
    );

    const updatedPrescriptions = medicalRecords
      .map((record) => {
        const medicines = Array.isArray(record.prescriptions)
          ? record.prescriptions
            .filter((medicine) =>
              String(medicine.medicineName || "").trim()
            )
            .map((medicine) => ({
              name: medicine.medicineName.trim(),
              medicineName: medicine.medicineName.trim(),
              dosage: medicine.dosage || "",
              frequency: medicine.frequency || "",
              duration: medicine.duration || "",
              quantity: medicine.quantity ?? "",
              instructions: medicine.instructions || ""
            }))
          : [];

        if (medicines.length === 0) return null;

        const prescriptionId = `PRES-${record.id}`;
        const previous = existingMap.get(prescriptionId);

        return {
          ...previous,
          id: prescriptionId,
          recordId: record.recordId || "",
          patientId: record.patientId || "",
          patientName: record.patientName || "",
          doctorName: record.doctorName || "",
          diagnosis: record.diagnosis || "",
          prescriptionDate: record.recordDate || "",
          createdAt: previous?.createdAt || new Date().toISOString(),
          medicines,
          notes: record.notes || "",
          status: previous?.status || "Pending"
        };
      })
      .filter(Boolean);

    localStorage.setItem(
      PRESCRIPTION_KEY,
      JSON.stringify(updatedPrescriptions)
    );

    window.dispatchEvent(new Event("prescriptions-updated"));
  } catch (error) {
    console.error("Prescription synchronization failed:", error);
  }
}

/* =========================================================
   DIAGNOSTIC BILLING SYNCHRONIZATION
========================================================= */

const syncDiagnosticBillingRequests = (medicalRecords) => {
  try {
    const previous = readStorage(DIAGNOSTIC_BILLING_KEY, []);

    const previousMap = new Map(
      (Array.isArray(previous) ? previous : []).map((item) => [
        item.requestId,
        item
      ])
    );

    const requests = [];

    medicalRecords.forEach((record, recordIndex) => {
      const commonDetails = {
        patientName: record.patientName || "",
        patientId: record.patientId || "",
        age: record.age || "",
        email: record.email || "",
        phone: record.phone || "",
        gender: record.gender || "",
        address: record.address || "",
        bloodGroup: record.bloodGroup || "",
        doctorName: record.doctorName || "",
        medicalRecordId: record.id,
        recordId: record.recordId || "",
        requestedDate: record.recordDate || ""
      };

      normalizeRequests(record.labRequests).forEach(
        (testName, testIndex) => {
          const requestId = createRequestId(
            record,
            recordIndex,
            testIndex,
            testName
          );

          const oldRequest = previousMap.get(requestId);

          requests.push({
            ...oldRequest,
            ...commonDetails,
            requestId,
            department: "Laboratory",
            serviceName: testName,
            testName,
            status: oldRequest?.status || "Pending",
            billId: oldRequest?.billId || ""
          });
        }
      );

      const radiologyRequests = Array.isArray(record.radiologyRequests)
        ? record.radiologyRequests
        : typeof record.radiologyRequests === "string"
          ? record.radiologyRequests.split(",").map((item) => item.trim())
          : [];

      radiologyRequests.forEach((scan, scanIndex) => {
        const scanName = getRadiologyScanName(scan);

        if (!scanName) return;

        const requestId = `DOC-RAD-${record.id ?? recordIndex}-${scanIndex}`;
        const oldRequest = previousMap.get(requestId);

        requests.push({
          ...oldRequest,
          ...commonDetails,
          requestId,
          department: "Radiology",
          serviceName: scanName,
          testName: scanName,
          status: oldRequest?.status || "Pending",
          billId: oldRequest?.billId || ""
        });
      });
    });

    // Retain billed requests even if a doctor removes a request.
    const billedRequests = (Array.isArray(previous) ? previous : [])
      .filter((item) => item.billId || item.status === "Billed")
      .filter(
        (item) =>
          !requests.some(
            (request) => request.requestId === item.requestId
          )
      );

    const updatedRequests = [...requests, ...billedRequests];

    localStorage.setItem(
      DIAGNOSTIC_BILLING_KEY,
      JSON.stringify(updatedRequests)
    );

    window.dispatchEvent(
      new Event("diagnostic-billing-requests-updated")
    );
  } catch (error) {
    console.error("Diagnostic billing synchronization failed:", error);
  }
};

/* =========================================================
   MULTI SELECT DROPDOWN
========================================================= */

function MultiSelectDropdown({
  label,
  placeholder,
  options,
  selected,
  onChange,
  isOpen,
  onToggle
}) {
  const safeSelected = Array.isArray(selected) ? selected : [];

  return (
    <div className="medical-field full">
      <label className="medical-multiselect-label">{label}</label>

      <div className="medical-multiselect">
        <button
          type="button"
          className="medical-multiselect-trigger"
          onClick={onToggle}
        >
          <span>
            {safeSelected.length > 0
              ? `${safeSelected.length} test(s) selected`
              : placeholder}
          </span>

          <ChevronDown
            size={17}
            className={
              isOpen
                ? "medical-select-arrow open"
                : "medical-select-arrow"
            }
          />
        </button>

        {isOpen && (
          <div className="medical-multiselect-menu">
            {options.map((option) => (
              <label
                className="medical-multiselect-option"
                key={option}
              >
                <input
                  type="checkbox"
                  checked={safeSelected.includes(option)}
                  onChange={() => onChange(option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        )}

        {safeSelected.length > 0 && (
          <div className="medical-selected-tests">
            {safeSelected.map((item) => (
              <span className="medical-test-tag" key={item}>
                {item}
                <button
                  type="button"
                  onClick={() => onChange(item)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

function MedicalRecords() {
  const [records, setRecords] = useState([]);
  const [patients, setPatients] = useState([]);

  const [labResults, setLabResults] = useState({});
  const [radiologyResults, setRadiologyResults] = useState({});
  const [radiologyCentreReports, setRadiologyCentreReports] = useState([]);

  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey());

  const [patientSearch, setPatientSearch] = useState("");
  const [showPatientOptions, setShowPatientOptions] = useState(false);
  const [openDropdown, setOpenDropdown] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);

  const [form, setForm] = useState({ ...emptyForm });
  const [availableMedicines, setAvailableMedicines] = useState([]);

  const selectedBasicSymptoms = normalizeBasicSymptoms(
    form.basicSymptoms
  );

  /* =======================================================
     LOAD PHARMACY MEDICINES
  ======================================================= */

  const loadPharmacyMedicines = () => {
    const parsed = readStorage(PHARMACY_MEDICINE_KEY, []);

    const validMedicines = Array.isArray(parsed)
      ? parsed.filter((item) => item && getMedicineName(item))
      : [];

    setAvailableMedicines(validMedicines);
  };

  /* =======================================================
     MERGE REGISTERED PATIENTS AND APPOINTMENT PATIENTS
  ======================================================= */

  const loadPatients = () => {
    const registeredPatients = readStorage(PATIENT_KEY, []);
    const appointments = getAppointments();

    const patientMap = new Map();

    const addPatient = (source) => {
      const patient = getPatientDetails(source);

      if (!patient.name) return;

      const uniqueKey = patient.patientId
        ? `id-${patient.patientId.toLowerCase()}`
        : patient.phone
          ? `phone-${patient.phone}`
          : `name-${patient.name.toLowerCase()}`;

      const existing = patientMap.get(uniqueKey);

      if (!existing) {
        patientMap.set(uniqueKey, {
          ...patient,
          id: uniqueKey
        });
        return;
      }

      // Enrich existing registered patient details from appointments.
      Object.keys(patient).forEach((key) => {
        if (!existing[key] && patient[key]) {
          existing[key] = patient[key];
        }
      });
    };

    // Registered patients are loaded first.
    (Array.isArray(registeredPatients) ? registeredPatients : [])
      .forEach(addPatient);

    // Appointment-only patients are also supported.
    (Array.isArray(appointments) ? appointments : [])
      .forEach(addPatient);

    setPatients(Array.from(patientMap.values()));
  };

  /* =======================================================
     LOAD ALL DATA
  ======================================================= */

  const loadData = () => {
    try {
      const savedRecords = getSavedData(MEDICAL_RECORD_KEY);
      const safeRecords = Array.isArray(savedRecords)
        ? savedRecords
        : [];

      setRecords(safeRecords);

      const savedLabResults = readStorage(LAB_RESULT_KEY, {});
      setLabResults(
        Array.isArray(savedLabResults) ? {} : savedLabResults
      );

      const savedRadiologyResults = readStorage(
        RADIOLOGY_RESULT_KEY,
        {}
      );

      setRadiologyResults(
        Array.isArray(savedRadiologyResults)
          ? {}
          : savedRadiologyResults
      );

      const savedRadiologyReports = readStorage(
        RADIOLOGY_CENTRE_KEY,
        []
      );

      setRadiologyCentreReports(
        Array.isArray(savedRadiologyReports)
          ? savedRadiologyReports
          : []
      );

      loadPatients();
      loadPharmacyMedicines();
    } catch (error) {
      console.error("Medical records loading failed:", error);
    }
  };

  useEffect(() => {
    loadData();

    const events = [
      "appointments-updated",
      "doctor-data-updated",
      "lab-results-updated",
      "radiology-results-updated",
      "radiology-data-updated",
      "hospital-data-updated",
      "patients-updated",
      "pharmacy-medicines-updated",
      "storage"
    ];

    events.forEach((eventName) => {
      window.addEventListener(eventName, loadData);
    });

    window.addEventListener("focus", loadData);

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, loadData);
      });

      window.removeEventListener("focus", loadData);
    };
  }, []);

  /* =======================================================
     PATIENT SEARCH
  ======================================================= */

  const filteredPatients = useMemo(() => {
    const searchText = patientSearch.toLowerCase().trim();

    if (!searchText) return patients;

    return patients.filter((patient) => {
      return (
        String(patient.name || "").toLowerCase().includes(searchText) ||
        String(patient.patientId || "").toLowerCase().includes(searchText) ||
        String(patient.phone || "").toLowerCase().includes(searchText)
      );
    });
  }, [patients, patientSearch]);

  const selectPatient = (patient) => {
    setForm((previous) => ({
      ...previous,
      patientName: patient.name || "",
      patientId: patient.patientId || "",
      age: patient.age || "",
      email: patient.email || "",
      phone: patient.phone || "",
      gender: patient.gender || "",
      address: patient.address || "",
      bloodGroup: patient.bloodGroup || ""
    }));

    setPatientSearch(patient.name || "");
    setShowPatientOptions(false);
  };

  /* =======================================================
     DATE FILTER AND SEARCH
  ======================================================= */

  const selectedDateRecords = useMemo(() => {
    return records.filter(
      (record) =>
        normalizeRecordDate(record.recordDate) === selectedDate
    );
  }, [records, selectedDate]);

  const filteredRecords = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    return selectedDateRecords.filter((record) => {
      if (!searchText) return true;

      return (
        String(record.patientName || "")
          .toLowerCase()
          .includes(searchText) ||
        String(record.patientId || "")
          .toLowerCase()
          .includes(searchText) ||
        String(record.diagnosis || "")
          .toLowerCase()
          .includes(searchText) ||
        String(record.recordId || "")
          .toLowerCase()
          .includes(searchText)
      );
    });
  }, [selectedDateRecords, search]);

  const selectedDatePatientCount = useMemo(() => {
    return new Set(
      selectedDateRecords
        .map((record) => String(record.patientId || "").trim())
        .filter(Boolean)
    ).size;
  }, [selectedDateRecords]);

  const selectedDateDiagnosisCount = useMemo(() => {
    return new Set(
      selectedDateRecords
        .map((record) =>
          String(record.diagnosis || "").trim().toLowerCase()
        )
        .filter(Boolean)
    ).size;
  }, [selectedDateRecords]);

  const resetDateFilter = () => {
    setSelectedDate(getLocalDateKey());
    setSearch("");
  };

  /* =======================================================
     FORM HELPERS
  ======================================================= */

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const toggleBasicSymptom = (symptom) => {
    setForm((previous) => {
      const current = normalizeBasicSymptoms(previous.basicSymptoms);

      const updated = current.includes(symptom)
        ? current.filter((item) => item !== symptom)
        : [...current, symptom];

      return {
        ...previous,
        basicSymptoms: updated
      };
    });
  };

  const clearBasicSymptoms = () => {
    setForm((previous) => ({
      ...previous,
      basicSymptoms: []
    }));
  };

  const toggleRequest = (field, option) => {
    setForm((previous) => {
      const current = Array.isArray(previous[field])
        ? previous[field]
        : normalizeRequests(previous[field]);

      return {
        ...previous,
        [field]: current.includes(option)
          ? current.filter((item) => item !== option)
          : [...current, option]
      };
    });
  };

  const getCombinedSymptoms = (basicSymptoms, manualSymptoms) => {
    const combined = [
      ...normalizeBasicSymptoms(basicSymptoms),
      ...String(manualSymptoms || "")
        .split(/[;,\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
    ];

    const seen = new Set();

    return combined.filter((item) => {
      const key = item.toLowerCase();

      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    });
  };

  /* =======================================================
     ADD AND EDIT MODALS
  ======================================================= */

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      recordDate: getLocalDateKey(),
      basicSymptoms: [],
      prescriptions: [],
      labRequests: [],
      radiologyRequests: []
    });

    setPatientSearch("");
    setShowPatientOptions(false);
    setOpenDropdown("");
    setViewRecord(null);
    setSelectedReport(null);
    setShowModal(true);
  };

  const openEditModal = (record) => {
    setEditingId(record.id);

    const oldSymptoms = String(record.symptoms || "")
      .split(/[;,\n]/)
      .map((item) => item.trim())
      .filter(Boolean);

    const savedBasicSymptoms = normalizeBasicSymptoms(
      record.basicSymptoms
    );

    const recoveredBasicSymptoms = savedBasicSymptoms.length
      ? savedBasicSymptoms
      : normalizeBasicSymptoms(oldSymptoms);

    const manualSymptoms = oldSymptoms
      .filter(
        (item) =>
          !recoveredBasicSymptoms.some(
            (saved) => saved.toLowerCase() === item.toLowerCase()
          )
      )
      .join("; ");

    setForm({
      ...emptyForm,
      ...record,
      patientId: record.patientId || "",
      recordDate:
        normalizeRecordDate(record.recordDate) || getLocalDateKey(),
      followUpDate: normalizeRecordDate(record.followUpDate),
      symptoms: manualSymptoms,
      basicSymptoms: recoveredBasicSymptoms,
      prescriptions: Array.isArray(record.prescriptions)
        ? record.prescriptions
        : [],
      labRequests: normalizeRequests(record.labRequests),
      radiologyRequests: normalizeRadiologyRequestNames(
        record.radiologyRequests
      )
    });

    setPatientSearch(record.patientName || "");
    setShowPatientOptions(false);
    setOpenDropdown("");
    setShowModal(true);
    setViewRecord(null);
    setSelectedReport(null);
  };

  /* =======================================================
     PRESCRIPTION EDITOR HELPERS
  ======================================================= */

  const addPrescriptionMedicine = () => {
    loadPharmacyMedicines();

    setForm((previous) => ({
      ...previous,
      prescriptions: [
        ...(Array.isArray(previous.prescriptions)
          ? previous.prescriptions
          : []),
        {
          medicineName: "",
          dosage: "",
          frequency: "",
          duration: "",
          quantity: "",
          instructions: ""
        }
      ]
    }));
  };

  const updatePrescriptionMedicine = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      prescriptions: (previous.prescriptions || []).map(
        (medicine, medicineIndex) =>
          medicineIndex === index
            ? { ...medicine, [field]: value }
            : medicine
      )
    }));
  };

  const removePrescriptionMedicine = (index) => {
    setForm((previous) => ({
      ...previous,
      prescriptions: (previous.prescriptions || []).filter(
        (_, medicineIndex) => medicineIndex !== index
      )
    }));
  };

  /* =======================================================
     SAVE MEDICAL RECORD
  ======================================================= */

  const handleSubmit = (event) => {
    event.preventDefault();

    if (
      !String(form.patientName || "").trim() ||
      !String(form.patientId || "").trim()
    ) {
      alert("Please select a patient with a valid Patient ID.");
      return;
    }

    if (!String(form.doctorName || "").trim()) {
      alert("Please enter the doctor name.");
      return;
    }

    if (!String(form.diagnosis || "").trim()) {
      alert("Please enter the diagnosis.");
      return;
    }

    if (!normalizeRecordDate(form.recordDate)) {
      alert("Please select a valid record date.");
      return;
    }

    if (
      form.followUpDate &&
      normalizeRecordDate(form.followUpDate) <
      normalizeRecordDate(form.recordDate)
    ) {
      alert("Follow-up date cannot be earlier than record date.");
      return;
    }

    const cleanLabRequests = normalizeRequests(form.labRequests)
      .filter((test) => LAB_OPTIONS.includes(test));

    const cleanRadiologyNames = normalizeRadiologyRequestNames(
      form.radiologyRequests
    ).filter((test) => RADIOLOGY_OPTIONS.includes(test));

    const cleanPrescriptions = (
      Array.isArray(form.prescriptions) ? form.prescriptions : []
    )
      .map((medicine) => ({
        medicineName: String(medicine.medicineName || "").trim(),
        dosage: medicine.dosage || "",
        frequency: medicine.frequency || "",
        duration: medicine.duration || "",
        quantity: medicine.quantity || "",
        instructions: medicine.instructions || ""
      }))
      .filter((medicine) => medicine.medicineName);

    const existingRecord = records.find(
      (record) => String(record.id) === String(editingId)
    );

    const previousRadiologyRequests = Array.isArray(
      existingRecord?.radiologyRequests
    )
      ? existingRecord.radiologyRequests
      : [];

    const cleanRadiologyRequests = cleanRadiologyNames.map(
      (scanName) => {
        const existingScan = previousRadiologyRequests.find(
          (scan) => getRadiologyScanName(scan) === scanName
        );

        return existingScan && typeof existingScan === "object"
          ? { ...existingScan, scanName }
          : scanName;
      }
    );

    const cleanBasicSymptoms = normalizeBasicSymptoms(
      form.basicSymptoms
    );

    const combinedSymptoms = getCombinedSymptoms(
      cleanBasicSymptoms,
      form.symptoms
    );

    const cleanForm = {
      ...form,
      patientName: String(form.patientName || "").trim(),
      patientId: String(form.patientId || "").trim(),
      doctorName: String(form.doctorName || "").trim(),
      diagnosis: String(form.diagnosis || "").trim(),
      recordDate: normalizeRecordDate(form.recordDate),
      followUpDate: normalizeRecordDate(form.followUpDate),
      basicSymptoms: cleanBasicSymptoms,
      symptoms: combinedSymptoms.join("; "),
      prescriptions: cleanPrescriptions,
      labRequests: cleanLabRequests,
      radiologyRequests: cleanRadiologyRequests
    };

    let updatedRecords;

    if (editingId !== null) {
      updatedRecords = records.map((record) =>
        String(record.id) === String(editingId)
          ? { ...record, ...cleanForm }
          : record
      );
    } else {
      const newId = Date.now();

      const newRecord = {
        id: newId,
        recordId: `MR-${String(newId).slice(-6)}`,
        ...cleanForm
      };

      updatedRecords = [newRecord, ...records];
    }

    try {
      saveData(MEDICAL_RECORD_KEY, updatedRecords);

      syncDiagnosticBillingRequests(updatedRecords);
      syncDoctorPrescriptions(updatedRecords);

      setRecords(updatedRecords);

      window.dispatchEvent(new Event("doctor-data-updated"));

      setShowModal(false);
      setEditingId(null);
      setForm({
        ...emptyForm,
        recordDate: getLocalDateKey()
      });

      setPatientSearch("");
      setShowPatientOptions(false);
      setOpenDropdown("");
    } catch (error) {
      console.error("Medical record save failed:", error);
      alert("Unable to save medical record. Please try again.");
    }
  };

  /* =======================================================
     DELETE MEDICAL RECORD
  ======================================================= */

  const deleteRecord = (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this medical record?"
      )
    ) {
      return;
    }

    const updatedRecords = records.filter(
      (record) => String(record.id) !== String(id)
    );

    try {
      saveData(MEDICAL_RECORD_KEY, updatedRecords);

      syncDiagnosticBillingRequests(updatedRecords);
      syncDoctorPrescriptions(updatedRecords);

      setRecords(updatedRecords);
      setViewRecord(null);
      setSelectedReport(null);

      window.dispatchEvent(new Event("doctor-data-updated"));
    } catch (error) {
      console.error("Medical record deletion failed:", error);
      alert("Unable to delete medical record.");
    }
  };

  /* =======================================================
     GET LAB AND RADIOLOGY REPORTS
  ======================================================= */

  const getRecordReports = (record, recordIndex, type) => {
    if (type === "lab") {
      const requests = normalizeRequests(record.labRequests);

      return requests.map((testName, testIndex) => {
        const requestId = createRequestId(
          record,
          recordIndex,
          testIndex,
          testName
        );

        const report = labResults?.[requestId] || null;

        return {
          requestId,
          testName,
          report,
          status: report ? "Completed" : "Pending",
          type: "lab"
        };
      });
    }

    const rawRequests = Array.isArray(record.radiologyRequests)
      ? record.radiologyRequests
      : typeof record.radiologyRequests === "string"
        ? record.radiologyRequests.split(",").map((item) => item.trim())
        : [];

    return rawRequests
      .map((scan, scanIndex) => {
        const testName = getRadiologyScanName(scan);

        if (!testName) return null;

        const requestId =
          `DOC-RAD-${record.id ?? recordIndex}-${scanIndex}`;

        const savedScan =
          scan && typeof scan === "object" ? scan : {};

        const fallbackReport =
          radiologyResults?.[requestId] || null;

        const centreReport = radiologyCentreReports.find(
          (item) =>
            String(item.requestId || "") === String(requestId)
        );

        const report = {
          ...(fallbackReport || {}),
          ...savedScan,
          ...(centreReport || {})
        };

        report.findings =
          centreReport?.findings ??
          savedScan.findings ??
          fallbackReport?.findings ??
          savedScan.finding ??
          fallbackReport?.finding ??
          fallbackReport?.resultValue ??
          "";

        report.impression =
          centreReport?.impression ??
          savedScan.impression ??
          fallbackReport?.impression ??
          fallbackReport?.interpretation ??
          "";

        report.radiologistName =
          centreReport?.radiologistName ??
          centreReport?.radiologist ??
          savedScan.radiologistName ??
          savedScan.radiologist ??
          fallbackReport?.radiologistName ??
          fallbackReport?.radiologist ??
          "";

        report.radiologistRemarks =
          centreReport?.radiologistRemarks ??
          centreReport?.remarks ??
          savedScan.radiologistRemarks ??
          savedScan.remarks ??
          fallbackReport?.radiologistRemarks ??
          fallbackReport?.remarks ??
          "";

        report.additionalRemarks =
          centreReport?.additionalRemarks ??
          savedScan.additionalRemarks ??
          fallbackReport?.additionalRemarks ??
          "";

        report.reportId =
          centreReport?.reportId ??
          savedScan.reportId ??
          fallbackReport?.reportId ??
          "";

        report.reportDate =
          centreReport?.reportDate ??
          savedScan.reportDate ??
          fallbackReport?.reportDate ??
          "";

        const status =
          centreReport?.status ||
          savedScan.resultStatus ||
          savedScan.reportStatus ||
          savedScan.status ||
          fallbackReport?.resultStatus ||
          fallbackReport?.reportStatus ||
          fallbackReport?.status ||
          "Pending";

        return {
          requestId,
          testName,
          report,
          status,
          type: "radiology"
        };
      })
      .filter(Boolean);
  };

  const currentRecordIndex = viewRecord
    ? records.findIndex(
      (record) => String(record.id) === String(viewRecord.id)
    )
    : -1;

  const currentLabReports =
    viewRecord && currentRecordIndex >= 0
      ? getRecordReports(viewRecord, currentRecordIndex, "lab")
      : [];

  const currentRadiologyReports =
    viewRecord && currentRecordIndex >= 0
      ? getRecordReports(viewRecord, currentRecordIndex, "radiology")
      : [];

  const openReport = (item) => setSelectedReport(item);
  const closeReport = () => setSelectedReport(null);

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div className="medical-page">

      {/* PAGE HEADING */}
      <div className="medical-heading">
        <div>
          <h1>Medical Records</h1>
          <p>
            Manage patient history, diagnoses, treatment and test reports.
          </p>
        </div>

        <button
          className="medical-add-btn"
          type="button"
          onClick={openAddModal}
        >
          <Plus size={18} />
          Add Medical Record
        </button>
      </div>

      {/* STATISTICS - SELECTED DATE */}
      <div className="medical-stats">
        <div className="medical-stat-card">
          <div className="medical-stat-icon purple">
            <FileText size={22} />
          </div>
          <div>
            <p>Records on Selected Date</p>
            <h2>{selectedDateRecords.length}</h2>
          </div>
        </div>

        <div className="medical-stat-card">
          <div className="medical-stat-icon blue">
            <UserRound size={22} />
          </div>
          <div>
            <p>Patients Recorded</p>
            <h2>{selectedDatePatientCount}</h2>
          </div>
        </div>

        <div className="medical-stat-card">
          <div className="medical-stat-icon green">
            <CalendarDays size={22} />
          </div>
          <div>
            <p>Selected Date Records</p>
            <h2>{selectedDateRecords.length}</h2>
          </div>
        </div>

        <div className="medical-stat-card">
          <div className="medical-stat-icon orange">
            <Activity size={22} />
          </div>
          <div>
            <p>Diagnoses</p>
            <h2>{selectedDateDiagnosisCount}</h2>
          </div>
        </div>
      </div>

      {/* MEDICAL RECORDS TABLE */}
      <div className="medical-content">
        <div className="medical-toolbar">
          <div>
            <h2>Patient Medical History</h2>
            <p>
              View and manage records for the selected date.
            </p>
          </div>

          <div className="medical-toolbar-actions">
            <div className="medical-date-filter">
              <CalendarDays size={18} />

              <input
                type="date"
                value={selectedDate}
                onChange={(event) => {
                  setSelectedDate(event.target.value);
                  setSearch("");
                }}
                aria-label="Filter medical records by date"
              />

              <button
                type="button"
                className="medical-today-btn"
                onClick={resetDateFilter}
              >
                Today
              </button>
            </div>

            <div className="medical-search">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search patient, ID or diagnosis..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="medical-table-wrap">
          <table className="medical-table">
            <thead>
              <tr>
                <th>Record ID</th>
                <th>Patient Name</th>
                <th>Patient ID</th>
                <th>Diagnosis</th>
                <th>Record Date</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredRecords.length > 0 ? (
                filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <span className="medical-record-id">
                        {record.recordId || "-"}
                      </span>
                    </td>

                    <td>
                      <div className="medical-patient-cell">
                        <div className="medical-avatar">
                          {(record.patientName || "P")
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <strong>{record.patientName}</strong>
                      </div>
                    </td>

                    <td>{record.patientId || "-"}</td>
                    <td>{record.diagnosis || "-"}</td>
                    <td>{formatDate(record.recordDate)}</td>

                    <td>
                      <div className="medical-actions">
                        <button
                          type="button"
                          title="View Medical Record and Test Reports"
                          className="medical-action view"
                          onClick={() => setViewRecord(record)}
                        >
                          <Eye size={17} />
                        </button>

                        <button
                          type="button"
                          title="Edit"
                          className="medical-action edit"
                          onClick={() => openEditModal(record)}
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          type="button"
                          title="Delete"
                          className="medical-action delete"
                          onClick={() => deleteRecord(record.id)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="medical-empty">
                    <ClipboardList size={36} />
                    <strong>No medical records found</strong>
                    <span>
                      {search
                        ? "No matching records found for the selected date."
                        : "No medical records available for the selected date."}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===================================================
          ADD / EDIT MEDICAL RECORD MODAL
      =================================================== */}

      {showModal && (
        <div className="medical-overlay">
          <div className="medical-modal">
            <div className="medical-modal-header">
              <div>
                <h2>
                  {editingId !== null
                    ? "Edit Medical Record"
                    : "Add Medical Record"}
                </h2>
                <p>
                  Select a patient and enter medical information.
                </p>
              </div>

              <button
                className="medical-close"
                type="button"
                onClick={() => setShowModal(false)}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="medical-form-grid">

                {/* PATIENT SEARCH */}
                <div className="medical-field patient-select-field">
                  <label>Patient Name *</label>

                  <div className="medical-patient-search">
                    <Search size={18} />

                    <input
                      type="text"
                      value={patientSearch}
                      placeholder="Search registered patient..."
                      autoComplete="off"
                      onFocus={() => setShowPatientOptions(true)}
                      onChange={(event) => {
                        const value = event.target.value;

                        setPatientSearch(value);

                        setForm((previous) => ({
                          ...previous,
                          patientName: "",
                          patientId: "",
                          age: "",
                          email: "",
                          phone: "",
                          gender: "",
                          address: "",
                          bloodGroup: ""
                        }));

                        setShowPatientOptions(true);
                      }}
                    />
                  </div>

                  {showPatientOptions && (
                    <div className="medical-patient-options">
                      {filteredPatients.length > 0 ? (
                        filteredPatients.map((patient) => (
                          <button
                            type="button"
                            key={patient.id}
                            className="medical-patient-option"
                            onClick={() => selectPatient(patient)}
                          >
                            <UserRound size={17} />

                            <span>
                              <strong>{patient.name}</strong>
                              <small>
                                {patient.patientId || "Patient ID unavailable"}
                                {patient.phone ? ` • ${patient.phone}` : ""}
                              </small>
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="medical-no-patients">
                          No matching patients found.
                        </div>
                      )}
                    </div>
                  )}

                  {patients.length === 0 && (
                    <small className="medical-help-text">
                      No registered patients or Reception appointments found.
                    </small>
                  )}
                </div>

                {/* PATIENT ID */}
                <label className="medical-field">
                  Patient ID *
                  <input
                    type="text"
                    name="patientId"
                    value={form.patientId}
                    placeholder="Automatically filled"
                    readOnly
                    required
                  />
                </label>

                {/* DOCTOR NAME */}
                <label className="medical-field">
                  Doctor Name *
                  <input
                    type="text"
                    name="doctorName"
                    value={form.doctorName}
                    onChange={updateField}
                    placeholder="Enter doctor name"
                    required
                  />
                </label>

                {/* RECORD DATE */}
                <label className="medical-field">
                  Record Date *
                  <input
                    type="date"
                    name="recordDate"
                    value={form.recordDate || ""}
                    onChange={updateField}
                    required
                  />
                </label>

                {/* FOLLOW UP DATE */}
                <label className="medical-field">
                  Follow-up Date
                  <input
                    type="date"
                    name="followUpDate"
                    value={form.followUpDate || ""}
                    min={form.recordDate || undefined}
                    onChange={updateField}
                  />
                </label>

                {/* DIAGNOSIS */}
                <label className="medical-field full">
                  Diagnosis *
                  <input
                    name="diagnosis"
                    value={form.diagnosis}
                    onChange={updateField}
                    placeholder="Enter diagnosis"
                    required
                  />
                </label>

                {/* BASIC SYMPTOMS */}
                <div className="medical-field full medical-symptom-section">
                  <div className="medical-symptom-heading">
                    <div>
                      <label>Basic Symptoms Suggestions</label>
                      <p>
                        Select the symptoms reported by the patient.
                      </p>
                    </div>

                    <span className="medical-symptom-count">
                      {selectedBasicSymptoms.length} Selected
                    </span>
                  </div>

                  {BASIC_SYMPTOM_OPTIONS.map((group) => (
                    <div
                      className="medical-symptom-group"
                      key={group.category}
                    >
                      <h4>{group.category}</h4>

                      <div className="medical-symptom-options">
                        {group.symptoms.map((symptom) => {
                          const selected =
                            selectedBasicSymptoms.includes(symptom);

                          return (
                            <button
                              key={symptom}
                              type="button"
                              className={`medical-symptom-chip ${selected ? "selected" : ""
                                }`}
                              onClick={() => toggleBasicSymptom(symptom)}
                              aria-pressed={selected}
                            >
                              {selected && <CheckCircle size={14} />}
                              {symptom}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {selectedBasicSymptoms.length > 0 && (
                    <button
                      type="button"
                      className="medical-clear-symptoms"
                      onClick={clearBasicSymptoms}
                    >
                      Clear selected symptoms
                    </button>
                  )}
                </div>

                {/* ADDITIONAL SYMPTOMS */}
                <label className="medical-field full">
                  Additional Symptoms
                  <textarea
                    name="symptoms"
                    value={form.symptoms || ""}
                    onChange={updateField}
                    placeholder="Enter other symptoms, separated by commas or new lines..."
                    rows="3"
                  />
                </label>

                {/* TREATMENT */}
                <label className="medical-field full">
                  Treatment Plan
                  <textarea
                    name="treatment"
                    value={form.treatment || ""}
                    onChange={updateField}
                    placeholder="Enter treatment details"
                    rows="3"
                  />
                </label>

                {/* PRESCRIPTION EDITOR */}
                <div className="medical-field full prescription-editor">
                  <div className="prescription-editor-heading">
                    <div>
                      <h3>Prescription Medicines</h3>
                      <p>
                        Select medicines from Pharmacy Inventory.
                      </p>

                      <small style={{ color: "#16a34a" }}>
                        {availableMedicines.length} medicines available in Pharmacy
                      </small>
                    </div>

                    <button
                      type="button"
                      className="prescription-add-btn"
                      onClick={addPrescriptionMedicine}
                    >
                      <Plus size={16} />
                      Add Medicine
                    </button>
                  </div>

                  {(form.prescriptions || []).map((medicine, index) => (
                    <div className="prescription-input-card" key={index}>
                      <div className="prescription-input-title">
                        <strong>Medicine {index + 1}</strong>

                        <button
                          type="button"
                          onClick={() => removePrescriptionMedicine(index)}
                          title="Remove medicine"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>

                      <div className="prescription-input-grid">
                        <label>
                          Medicine Name *
                          <select
                            value={medicine.medicineName || ""}
                            onChange={(event) =>
                              updatePrescriptionMedicine(
                                index,
                                "medicineName",
                                event.target.value
                              )
                            }
                            required
                          >
                            <option value="">Select Pharmacy Medicine</option>

                            {availableMedicines.map((item, medicineIndex) => (
                              <option
                                key={item.id || medicineIndex}
                                value={getMedicineName(item)}
                              >
                                {getMedicineName(item)} - Stock:{" "}
                                {item.stock ?? "N/A"}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label>
                          Dosage
                          <input
                            type="text"
                            value={medicine.dosage || ""}
                            onChange={(event) =>
                              updatePrescriptionMedicine(
                                index,
                                "dosage",
                                event.target.value
                              )
                            }
                            placeholder="e.g. 500 mg"
                          />
                        </label>

                        <label>
                          Frequency
                          <select
                            value={medicine.frequency || ""}
                            onChange={(event) =>
                              updatePrescriptionMedicine(
                                index,
                                "frequency",
                                event.target.value
                              )
                            }
                          >
                            <option value="">Select frequency</option>
                            <option value="Once daily">Once daily</option>
                            <option value="Twice daily">Twice daily</option>
                            <option value="Three times daily">
                              Three times daily
                            </option>
                            <option value="Morning">Morning</option>
                            <option value="Afternoon">Afternoon</option>
                            <option value="Night">Night</option>
                            <option value="Before food">Before food</option>
                            <option value="After food">After food</option>
                          </select>
                        </label>

                        <label>
                          Duration
                          <input
                            type="text"
                            value={medicine.duration || ""}
                            onChange={(event) =>
                              updatePrescriptionMedicine(
                                index,
                                "duration",
                                event.target.value
                              )
                            }
                            placeholder="e.g. 5 days"
                          />
                        </label>

                        <label>
                          Quantity
                          <input
                            type="number"
                            min="1"
                            value={medicine.quantity || ""}
                            onChange={(event) =>
                              updatePrescriptionMedicine(
                                index,
                                "quantity",
                                event.target.value
                              )
                            }
                            placeholder="Enter quantity"
                          />
                        </label>

                        <label className="prescription-instructions">
                          Instructions
                          <input
                            type="text"
                            value={medicine.instructions || ""}
                            onChange={(event) =>
                              updatePrescriptionMedicine(
                                index,
                                "instructions",
                                event.target.value
                              )
                            }
                            placeholder="Additional instructions"
                          />
                        </label>
                      </div>
                    </div>
                  ))}

                  {(form.prescriptions || []).length === 0 && (
                    <div className="prescription-empty">
                      Click Add Medicine to select a medicine from Pharmacy Inventory.
                    </div>
                  )}

                  {availableMedicines.length === 0 && (
                    <p style={{ color: "#dc2626" }}>
                      No Pharmacy medicines found.
                    </p>
                  )}
                </div>

                {/* LAB REQUESTS */}
                <MultiSelectDropdown
                  label="Laboratory Requests"
                  placeholder="Select Laboratory Tests"
                  options={LAB_OPTIONS}
                  selected={normalizeRequests(form.labRequests)}
                  onChange={(option) =>
                    toggleRequest("labRequests", option)
                  }
                  isOpen={openDropdown === "lab"}
                  onToggle={() =>
                    setOpenDropdown(
                      openDropdown === "lab" ? "" : "lab"
                    )
                  }
                />

                {/* RADIOLOGY REQUESTS */}
                <MultiSelectDropdown
                  label="Radiology Requests"
                  placeholder="Select Radiology Tests"
                  options={RADIOLOGY_OPTIONS}
                  selected={normalizeRadiologyRequestNames(
                    form.radiologyRequests
                  )}
                  onChange={(option) =>
                    toggleRequest("radiologyRequests", option)
                  }
                  isOpen={openDropdown === "radiology"}
                  onToggle={() =>
                    setOpenDropdown(
                      openDropdown === "radiology" ? "" : "radiology"
                    )
                  }
                />

                {/* NOTES */}
                <label className="medical-field full">
                  Additional Notes
                  <textarea
                    name="notes"
                    value={form.notes || ""}
                    onChange={updateField}
                    placeholder="Additional medical notes"
                    rows="3"
                  />
                </label>
              </div>

              <div className="medical-modal-footer">
                <button
                  type="button"
                  className="medical-cancel-btn"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="medical-save-btn"
                >
                  {editingId !== null ? "Update Record" : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================
          VIEW MEDICAL RECORD
      =================================================== */}

      {viewRecord && (
        <div className="medical-overlay">
          <div className="medical-modal medical-details-modal">
            <div className="medical-modal-header">
              <div>
                <h2>Medical Record Details</h2>
                <p>{viewRecord.recordId}</p>
              </div>

              <button
                className="medical-close"
                type="button"
                onClick={() => setViewRecord(null)}
              >
                <X size={21} />
              </button>
            </div>

            <div className="medical-details">
              <div className="medical-detail-top">
                <div className="medical-avatar large">
                  {(viewRecord.patientName || "P")
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div>
                  <h3>{viewRecord.patientName}</h3>
                  <span>
                    Patient ID: {viewRecord.patientId || "-"}
                  </span>
                  <p>{formatDate(viewRecord.recordDate)}</p>
                </div>
              </div>

              {[
                ["Diagnosis", viewRecord.diagnosis],
                [
                  "Basic Symptoms",
                  normalizeBasicSymptoms(viewRecord.basicSymptoms).join(", ")
                ],
                [
                  "Additional Symptoms",
                  getAdditionalSymptoms(viewRecord)
                ],
                ["Treatment Plan", viewRecord.treatment],
                ["Medications", viewRecord.medications],
                [
                  "Follow-up Date",
                  formatDate(viewRecord.followUpDate)
                ],
                ["Additional Notes", viewRecord.notes]
              ].map(([label, value]) => (
                <div className="medical-detail-item" key={label}>
                  <strong>{label}</strong>
                  <p>{value || "Not provided"}</p>
                </div>
              ))}

              {/* LABORATORY REPORTS */}
              <div className="medical-report-section">
                <h3>
                  <FlaskConical size={19} />
                  Laboratory Test Results
                </h3>

                {currentLabReports.length > 0 ? (
                  <div className="medical-report-list">
                    {currentLabReports.map((item) => (
                      <div
                        className="medical-report-row"
                        key={item.requestId}
                      >
                        <div className="medical-report-info">
                          <strong>{item.testName}</strong>

                          {item.report ? (
                            <span className="medical-report-value">
                              Result: {item.report.resultValue ?? "-"}{" "}
                              {item.report.unit || ""}
                            </span>
                          ) : (
                            <span className="medical-report-pending">
                              <Clock size={14} />
                              Result Pending
                            </span>
                          )}
                        </div>

                        <div className="medical-report-right">
                          <span
                            className={`medical-report-status ${item.report ? "completed" : "pending"
                              }`}
                          >
                            {item.status}
                          </span>

                          {item.report && (
                            <button
                              type="button"
                              className="medical-view-report-btn"
                              onClick={() => openReport(item)}
                            >
                              <Eye size={15} />
                              View Result
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="medical-no-report">
                    No laboratory tests requested.
                  </p>
                )}
              </div>

              {/* RADIOLOGY REPORTS */}
              <div className="medical-report-section">
                <h3>
                  <Scan size={19} />
                  Radiology Test Results
                </h3>

                {currentRadiologyReports.length > 0 ? (
                  <div className="medical-report-list">
                    {currentRadiologyReports.map((item) => {
                      const report = item.report || {};

                      const isCompleted = [
                        "Completed",
                        "Delivered"
                      ].includes(item.status);

                      return (
                        <div
                          className="medical-report-row"
                          key={item.requestId}
                        >
                          <div className="medical-report-info">
                            <strong>{item.testName}</strong>

                            <span className="medical-report-value">
                              Report ID: {report.reportId || "Not generated"}
                            </span>

                            {report.radiologistName && (
                              <span className="medical-report-value">
                                Radiologist: {report.radiologistName}
                              </span>
                            )}

                            {report.reportDate && (
                              <span className="medical-report-value">
                                Report Date: {formatDate(report.reportDate)}
                              </span>
                            )}

                            {isCompleted ? (
                              <span className="medical-report-value">
                                {report.findings ||
                                  report.impression ||
                                  "Report completed"}
                              </span>
                            ) : (
                              <span className="medical-report-pending">
                                <Clock size={14} />
                                {item.status === "Pending"
                                  ? "Result Pending"
                                  : `Report ${item.status}`}
                              </span>
                            )}
                          </div>

                          <div className="medical-report-right">
                            <span
                              className={`medical-report-status ${isCompleted ? "completed" : "pending"
                                }`}
                            >
                              {item.status}
                            </span>

                            {(report.reportId || isCompleted) && (
                              <button
                                type="button"
                                className="medical-view-report-btn"
                                onClick={() => openReport(item)}
                              >
                                <Eye size={15} />
                                View Report
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="medical-no-report">
                    No radiology tests requested.
                  </p>
                )}
              </div>
            </div>

            <div className="medical-modal-footer">
              <button
                type="button"
                className="medical-cancel-btn"
                onClick={() => setViewRecord(null)}
              >
                Close
              </button>

              <button
                type="button"
                className="medical-save-btn"
                onClick={() => openEditModal(viewRecord)}
              >
                <Pencil size={16} />
                Edit Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================
          INDIVIDUAL LAB / RADIOLOGY REPORT
      =================================================== */}

      {selectedReport && viewRecord && (
        <div className="medical-overlay">
          <div className="medical-modal medical-report-detail-modal">
            <div className="medical-modal-header">
              <div>
                <h2>
                  {selectedReport.type === "lab"
                    ? "Laboratory Report"
                    : "Radiology Report"}
                </h2>
                <p>{selectedReport.testName}</p>
              </div>

              <button
                className="medical-close"
                type="button"
                onClick={closeReport}
              >
                <X size={21} />
              </button>
            </div>

            <div className="medical-report-document">
              <div className="medical-report-document-heading">
                <FileCheck size={30} />
                <h2>DIAGNOSTIC TEST REPORT</h2>
                <p>
                  {selectedReport.type === "lab"
                    ? "Laboratory Department"
                    : "Radiology Department"}
                </p>
              </div>

              <div className="medical-report-detail-grid">
                <div>
                  <span>Patient Name</span>
                  <strong>{viewRecord.patientName}</strong>
                </div>

                <div>
                  <span>Patient ID</span>
                  <strong>{viewRecord.patientId || "N/A"}</strong>
                </div>

                <div>
                  <span>Blood Group</span>
                  <strong>
                    {selectedReport.report?.bloodGroup ||
                      selectedReport.report?.patientBloodGroup ||
                      viewRecord.bloodGroup ||
                      "Not Available"}
                  </strong>
                </div>

                <div>
                  <span>Test Name</span>
                  <strong>{selectedReport.testName}</strong>
                </div>

                <div>
                  <span>Report Date</span>
                  <strong>
                    {formatDate(
                      selectedReport.report?.reportDate ||
                      selectedReport.report?.updatedAt
                    )}
                  </strong>
                </div>

                <div>
                  <span>Report ID</span>
                  <strong>
                    {selectedReport.report?.reportId || "Not generated"}
                  </strong>
                </div>

                <div>
                  <span>Report Status</span>
                  <strong>
                    {selectedReport.report?.resultStatus ||
                      selectedReport.report?.reportStatus ||
                      selectedReport.report?.status ||
                      "Pending"}
                  </strong>
                </div>
              </div>

              {selectedReport.type === "lab" ? (
                <>
                  <h3>Laboratory Findings</h3>

                  <div className="medical-detail-item">
                    <strong>Test Result</strong>
                    <p>
                      {selectedReport.report?.resultValue ?? "N/A"}{" "}
                      {selectedReport.report?.unit || ""}
                    </p>
                  </div>

                  <div className="medical-detail-item">
                    <strong>Reference Range</strong>
                    <p>
                      {selectedReport.report?.referenceRange || "N/A"}
                    </p>
                  </div>

                  <div className="medical-detail-item">
                    <strong>Interpretation</strong>
                    <p>
                      {selectedReport.report?.interpretation || "N/A"}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <h3>Radiology Findings</h3>

                  <div className="medical-detail-item">
                    <strong>Radiologist</strong>
                    <p>
                      {selectedReport.report?.radiologistName || "N/A"}
                    </p>
                  </div>

                  <div className="medical-detail-item">
                    <strong>Findings</strong>
                    <p>
                      {selectedReport.report?.findings || "N/A"}
                    </p>
                  </div>

                  <div className="medical-detail-item">
                    <strong>Impression</strong>
                    <p>
                      {selectedReport.report?.impression || "N/A"}
                    </p>
                  </div>

                  <div className="medical-detail-item">
                    <strong>Additional Remarks</strong>
                    <p>
                      {selectedReport.report?.additionalRemarks ||
                        "No additional remarks."}
                    </p>
                  </div>

                  <div className="medical-detail-item">
                    <strong>Radiologist Remarks</strong>
                    <p>
                      {selectedReport.report?.radiologistRemarks ||
                        "No radiologist remarks."}
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="medical-modal-footer">
              <button
                type="button"
                className="medical-cancel-btn"
                onClick={closeReport}
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MedicalRecords;

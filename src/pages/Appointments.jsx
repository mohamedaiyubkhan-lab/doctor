
import React, { useEffect, useMemo, useState } from "react";

import {
  CalendarDays,
  Search,
  Clock,
  CheckCircle,
  Users,
  Edit,
  Trash2,
  X,
  Filter,
  RotateCcw,
} from "lucide-react";

import {
  getAppointments,
  saveAppointments,
} from "../utils/appointmentStorage";

import "./Appointments.css";

const getTodayDate = () => {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

// Supports YYYY-MM-DD, ISO date-time, DD-MM-YYYY,
// DD/MM/YYYY and DD.MM.YYYY.
const normalizeDate = (value) => {
  if (!value) return "";

  const raw = String(value).trim();

  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);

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
      return "";
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const localMatch = raw.match(
    /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/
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
      return "";
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return "";
};

const getDate = (item) =>
  normalizeDate(
    item?.date ||
    item?.appointmentDate ||
    item?.bookingDate ||
    item?.scheduledDate ||
    ""
  );

const getTime = (item) =>
  item?.time || item?.appointmentTime || "";

const getPatientName = (item) =>
  item?.patientName ||
  item?.patient ||
  item?.name ||
  "Unknown Patient";

const getTokenNumber = (item) =>
  item?.tokenNumber || item?.token || "-";

const getStatus = (item) => {
  const value = String(
    item?.status ||
    item?.appointmentStatus ||
    item?.bookingStatus ||
    "Pending"
  ).trim().toLowerCase();

  const statusMap = {
    pending: "Pending",
    scheduled: "Pending",
    confirmed: "Confirmed",
    completed: "Completed",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    progress: "Confirmed",
  };

  return statusMap[value] || "Pending";
};

const getAppointmentList = () => {
  try {
    const data = getAppointments();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Unable to load appointments:", error);
    return [];
  }
};

function Appointments() {
  const [appointments, setAppointments] = useState(getAppointmentList);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Default: today's appointments only
  const [selectedDate, setSelectedDate] = useState(getTodayDate);

  const [editingAppointment, setEditingAppointment] = useState(null);

  // Refresh appointments
  const loadAppointments = () => {
    setAppointments(getAppointmentList());
  };

  // Initial load and synchronization with Reception
  useEffect(() => {
    loadAppointments();

    const handleStorage = (event) => {
      if (!event || event.key === null || event.key === "hospital_appointments") {
        loadAppointments();
      }
    };

    window.addEventListener("appointments-updated", loadAppointments);
    window.addEventListener("hospital-data-updated", loadAppointments);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", loadAppointments);
    window.addEventListener("pageshow", loadAppointments);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadAppointments();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("appointments-updated", loadAppointments);
      window.removeEventListener("hospital-data-updated", loadAppointments);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", loadAppointments);
      window.removeEventListener("pageshow", loadAppointments);

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, []);

  // All appointments for the selected date
  const dateAppointments = useMemo(() => {
    return appointments.filter(
      (item) => getDate(item) === selectedDate
    );
  }, [appointments, selectedDate]);

  // Selected-date statistics
  const totalCount = dateAppointments.length;

  const confirmedCount = dateAppointments.filter(
    (item) => getStatus(item) === "Confirmed"
  ).length;

  const pendingCount = dateAppointments.filter(
    (item) => getStatus(item) === "Pending"
  ).length;

  const completedCount = dateAppointments.filter(
    (item) => getStatus(item) === "Completed"
  ).length;

  // Search and status filter within the selected date
  const filteredAppointments = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return dateAppointments
      .filter((item) => {
        const searchableValues = [
          getPatientName(item),
          item.phone,
          item.patientId,
          item.reason,
          item.doctor,
          item.doctorName,
          item.department,
          getTokenNumber(item),
          item.id,
        ];

        const matchesSearch =
          !searchText ||
          searchableValues.some((value) =>
            String(value || "").toLowerCase().includes(searchText)
          );

        const status = getStatus(item);

        const matchesStatus =
          statusFilter === "All" ||
          status === statusFilter;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const dateA = `${getDate(a)}T${getTime(a)}`;
        const dateB = `${getDate(b)}T${getTime(b)}`;

        return dateA.localeCompare(dateB);
      });
  }, [dateAppointments, search, statusFilter]);

  // Save updated appointments
  const persistAppointments = (updated) => {
    try {
      saveAppointments(updated);

      // Read back shared storage
      setAppointments(getAppointmentList());

      return true;
    } catch (error) {
      console.error("Unable to save appointments:", error);
      alert("Unable to save appointment changes. Please try again.");
      return false;
    }
  };

  // Update appointment status
  const updateStatus = (id, newStatus) => {
    const latest = getAppointmentList();

    const updated = latest.map((item) =>
      String(item.id) === String(id)
        ? {
          ...item,
          status: newStatus,
          appointmentStatus: newStatus,
          bookingStatus: newStatus,
          updatedAt: new Date().toISOString(),
        }
        : item
    );

    persistAppointments(updated);
  };

  // Delete appointment
  const deleteAppointment = (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this appointment?"
    );

    if (!confirmDelete) return;

    const latest = getAppointmentList();

    const updated = latest.filter(
      (item) => String(item.id) !== String(id)
    );

    persistAppointments(updated);
  };

  // Edit appointment
  const openEditModal = (appointment) => {
    setEditingAppointment({
      ...appointment,
      date: getDate(appointment),
      time: getTime(appointment),
      reason: appointment.reason || "",
      status: getStatus(appointment),
    });
  };

  const handleEditChange = (event) => {
    const { name, value } = event.target;

    setEditingAppointment((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Save edited appointment
  const saveEditedAppointment = (event) => {
    event.preventDefault();

    if (!editingAppointment) return;

    if (!editingAppointment.date || !editingAppointment.time) {
      alert("Please select appointment date and time.");
      return;
    }

    const latest = getAppointmentList();

    const updated = latest.map((item) =>
      String(item.id) === String(editingAppointment.id)
        ? {
          ...item,
          date: editingAppointment.date,
          time: editingAppointment.time,
          appointmentDate: editingAppointment.date,
          appointmentTime: editingAppointment.time,
          reason: editingAppointment.reason,
          status: editingAppointment.status,
          appointmentStatus: editingAppointment.status,
          bookingStatus: editingAppointment.status,
          updatedAt: new Date().toISOString(),
        }
        : item
    );

    const saved = persistAppointments(updated);

    if (saved) {
      setSelectedDate(editingAppointment.date);
      setSearch("");
      setStatusFilter("All");
      setEditingAppointment(null);
    }
  };

  // Format date
  const formatDate = (date) => {
    if (!date) return "-";

    const normalized = normalizeDate(date);

    if (!normalized) return date;

    const parsed = new Date(`${normalized}T00:00:00`);

    return parsed.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Format time
  const formatTime = (time) => {
    if (!time) return "-";

    const value = String(time).trim();

    if (/\b(AM|PM)\b/i.test(value)) {
      return value;
    }

    const match = value.match(/^(\d{1,2}):(\d{2})$/);

    if (!match) return value;

    const hours = Number(match[1]);
    const minutes = Number(match[2]);

    if (hours > 23 || minutes > 59) return value;

    const date = new Date();
    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Reset filters to today's appointments
  const resetDateFilter = () => {
    setSelectedDate(getTodayDate());
    setSearch("");
    setStatusFilter("All");
  };

  const stats = [
    {
      title: "Total Appointments",
      value: totalCount,
      icon: CalendarDays,
      color: "blue",
    },
    {
      title: "Confirmed Appointments",
      value: confirmedCount,
      icon: CheckCircle,
      color: "purple",
    },
    {
      title: "Pending Appointments",
      value: pendingCount,
      icon: Users,
      color: "orange",
    },
    {
      title: "Completed Appointments",
      value: completedCount,
      icon: CheckCircle,
      color: "green",
    },
  ];

  return (
    <div className="appointments-page">

      {/* Page Header */}
      <div className="appointment-page-header">
        <div>
          <span className="appointment-label">
            DOCTOR PORTAL
          </span>

          <h1>Appointments</h1>

          <p>
            View and manage your patient appointments.
          </p>
        </div>

        <div className="appointment-header-icon">
          <CalendarDays size={35} />
        </div>
      </div>

      {/* Date Filter */}
      <div className="doctor-appointment-date-filter">

        <div className="doctor-appointment-date-info">
          <CalendarDays size={22} />

          <div>
            <h3>Appointment Date</h3>
            <p>
              Select a date to view its scheduled appointments.
            </p>
          </div>
        </div>

        <div className="doctor-appointment-date-controls">

          <input
            type="date"
            value={selectedDate}
            onChange={(event) => {
              setSelectedDate(event.target.value);
              setSearch("");
              setStatusFilter("All");
            }}
            aria-label="Select appointment date"
          />

          <button
            type="button"
            onClick={resetDateFilter}
            className="doctor-appointment-reset-btn"
          >
            <RotateCcw size={16} />
            Today / Reset
          </button>

        </div>

      </div>

      {/* Statistics */}
      <div className="appointment-stats">

        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="appointment-stat-card"
              key={item.title}
            >
              <div className={`appointment-stat-icon ${item.color}`}>
                <Icon size={22} />
              </div>

              <div>
                <h2>{item.value}</h2>
                <p>{item.title}</p>
              </div>
            </div>
          );
        })}

      </div>

      {/* Appointment Table */}
      <div className="appointment-table-card">

        <div className="appointment-table-header">

          <div>
            <h2>Appointment List</h2>

            <p>
              Appointments for{" "}
              <strong>{formatDate(selectedDate)}</strong>
            </p>
          </div>

          <span className="appointment-total">
            {filteredAppointments.length} Records
          </span>

        </div>

        {/* Search and Filter */}
        <div className="appointment-toolbar">

          <div className="appointment-search">
            <Search size={19} />

            <input
              type="text"
              placeholder="Search patient, phone or reason..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="appointment-filter">

            <Filter size={17} />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="All">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>

          </div>

        </div>

        {/* Appointment List */}
        <div className="appointment-table-wrapper">

          <table className="appointment-table">

            <thead>
              <tr>
                <th>Patient Details</th>
                <th>Token Number</th>
                <th>Date</th>
                <th>Time</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredAppointments.length > 0 ? (

                filteredAppointments.map((item, index) => {
                  const status = getStatus(item);

                  return (
                    <tr key={item.id || index}>

                      <td>
                        <div className="appointment-patient">

                          <div className="appointment-avatar">
                            <Users size={18} />
                          </div>

                          <div>
                            <h4>{getPatientName(item)}</h4>

                            <p>
                              {item.phone || "No phone number"}
                            </p>

                            <small>{item.patientId || ""}</small>
                          </div>

                        </div>
                      </td>

                      <td>
                        <span className="appointment-token">
                          {getTokenNumber(item)}
                        </span>
                      </td>

                      <td>
                        {formatDate(getDate(item))}
                      </td>

                      <td>
                        <span className="appointment-time">
                          <Clock size={14} />
                          {formatTime(getTime(item))}
                        </span>
                      </td>

                      <td>
                        {item.reason || "General Consultation"}
                      </td>

                      <td>
                        <select
                          className={`appointment-status-select ${status.toLowerCase()}`}
                          value={status}
                          onChange={(event) =>
                            updateStatus(item.id, event.target.value)
                          }
                          aria-label={`Update status for ${getPatientName(item)}`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>

                      <td>
                        <div className="doctor-appointment-actions">

                          <button
                            type="button"
                            className="doctor-appointment-edit-btn"
                            title="Edit appointment"
                            onClick={() => openEditModal(item)}
                          >
                            <Edit size={16} />
                          </button>

                          <button
                            type="button"
                            className="doctor-appointment-delete-btn"
                            title="Delete appointment"
                            onClick={() => deleteAppointment(item.id)}
                          >
                            <Trash2 size={16} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })

              ) : (

                <tr>
                  <td colSpan="7">

                    <div className="appointment-empty">

                      <CalendarDays size={42} />

                      <h3>No appointments found</h3>

                      <p>
                        {search || statusFilter !== "All"
                          ? "No appointments match your search or status filter for this date."
                          : "No appointments are scheduled for this date."}
                      </p>

                    </div>

                  </td>
                </tr>

              )}

            </tbody>

          </table>

        </div>

        <div className="doctor-appointment-footer">
          Showing {filteredAppointments.length} of{" "}
          {dateAppointments.length} appointments for the selected date.
        </div>

      </div>

      {/* Edit Appointment Modal */}
      {editingAppointment && (

        <div
          className="appointment-modal-overlay"
          onClick={() => setEditingAppointment(null)}
        >

          <div
            className="appointment-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="appointment-modal-header">

              <div>
                <h2>Edit Appointment</h2>
                <p>Update patient appointment details.</p>
              </div>

              <button
                type="button"
                className="appointment-close-btn"
                onClick={() => setEditingAppointment(null)}
              >
                <X size={21} />
              </button>

            </div>

            <form onSubmit={saveEditedAppointment}>

              <div className="appointment-form-group">

                <label>Patient Name</label>

                <input
                  type="text"
                  value={getPatientName(editingAppointment)}
                  disabled
                />

              </div>

              <div className="appointment-form-row">

                <div className="appointment-form-group">

                  <label>Appointment Date</label>

                  <input
                    type="date"
                    name="date"
                    value={editingAppointment.date || ""}
                    onChange={handleEditChange}
                    required
                  />

                </div>

                <div className="appointment-form-group">

                  <label>Appointment Time</label>

                  <input
                    type="time"
                    name="time"
                    value={editingAppointment.time || ""}
                    onChange={handleEditChange}
                    required
                  />

                </div>

              </div>

              <div className="appointment-form-group">

                <label>Reason for Visit</label>

                <textarea
                  name="reason"
                  value={editingAppointment.reason || ""}
                  onChange={handleEditChange}
                  rows="3"
                  placeholder="Enter reason for visit"
                />

              </div>

              <div className="appointment-form-group">

                <label>Appointment Status</label>

                <select
                  name="status"
                  value={editingAppointment.status || "Pending"}
                  onChange={handleEditChange}
                >
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>

              </div>

              <div className="appointment-modal-actions">

                <button
                  type="button"
                  className="appointment-cancel-btn"
                  onClick={() => setEditingAppointment(null)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="appointment-save-btn"
                >
                  Save Changes
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

export default Appointments;

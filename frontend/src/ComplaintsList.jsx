import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Activity, AlertTriangle, ArrowUpRight, CheckCircle2, Clock3, FileText, Filter, MapPinned, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import "leaflet/dist/leaflet.css";

const API_URL = "http://127.0.0.1:8000";
const STATUS_OPTIONS = ["Reported", "Verified", "Assigned", "In Progress", "Resolved"];

function ComplaintMap({ complaints }) {
  const mapped = complaints.filter((item) => item.latitude !== null && item.latitude !== undefined && item.longitude !== null && item.longitude !== undefined && Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)));
  const center = mapped.length ? [Number(mapped[0].latitude), Number(mapped[0].longitude)] : [15.3173, 75.7139];
  const clusters = useMemo(() => {
    const counts = {};
    mapped.forEach((item) => {
      const key = `${Number(item.latitude).toFixed(3)},${Number(item.longitude).toFixed(3)}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [complaints]);

  return (
    <section className="map-section">
      <div className="panel-section-heading"><div><span className="section-kicker">LOCATION INTELLIGENCE</span><h3>Issue map</h3></div><span className="map-count"><MapPinned size={13} /> {mapped.length} mapped</span></div>
      {mapped.length ? <>
        <MapContainer key={`${center[0]}-${center[1]}-${mapped.length}`} center={center} zoom={13} scrollWheelZoom className="complaint-map">
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {mapped.map((item) => {
            const key = `${Number(item.latitude).toFixed(3)},${Number(item.longitude).toFixed(3)}`;
            const isHigh = item.priority_level === "High";
            return <CircleMarker key={item.complaint_id} center={[Number(item.latitude), Number(item.longitude)]} radius={Math.min(7 + (clusters[key] - 1) * 2, 17)} pathOptions={{ color: isHigh ? "#dc5b52" : "#2764d8", fillColor: isHigh ? "#ef7468" : "#4f8cf5", fillOpacity: 0.72, weight: 2 }}>
              <Popup><strong>Complaint #{item.complaint_id}</strong><br />{item.predicted_category || item.category}<br />{item.location}<br />Priority: {item.priority_level || "Not set"}<br />Approx. nearby reports: {clusters[key]}</Popup>
            </CircleMarker>;
          })}
        </MapContainer>
        <p className="map-note">Map pins use submitted GPS coordinates. Group counts are approximate, based on rounded coordinates.</p>
      </> : <div className="map-empty"><MapPinned size={24} /><strong>No mapped reports yet</strong><span>New reports with GPS coordinates will appear here.</span></div>}
    </section>
  );
}

function ComplaintsList() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [assignments, setAssignments] = useState({});
  const [trackingCode, setTrackingCode] = useState("");
  const [trackedComplaint, setTrackedComplaint] = useState(null);
  const [trackingError, setTrackingError] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const fetchComplaints = async () => {
    try {
      const response = await fetch(`${API_URL}/complaints`);
      if (!response.ok) throw new Error(`Could not load reports (HTTP ${response.status}).`);
      const data = await response.json();
      setComplaints(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load complaints. Check the backend server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
    const refresh = () => fetchComplaints();
    window.addEventListener("complaint-submitted", refresh);
    return () => window.removeEventListener("complaint-submitted", refresh);
  }, []);

  const summary = useMemo(() => ({
    total: complaints.length,
    open: complaints.filter((item) => item.status !== "Resolved").length,
    high: complaints.filter((item) => item.priority_level === "High").length,
    duplicates: complaints.filter((item) => Boolean(item.duplicate_of_id)).length
  }), [complaints]);

  const visibleComplaints = useMemo(() => complaints.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [item.complaint_id, item.category, item.description, item.location, item.recommended_department].some((value) => String(value || "").toLowerCase().includes(query));
    const matchesStatus = statusFilter === "All" || (item.status || "Reported") === statusFilter;
    return matchesSearch && matchesStatus;
  }), [complaints, search, statusFilter]);

  const updateStatus = async (id, status) => {
    setUpdatingId(id); setError("");
    try {
      const response = await fetch(`${API_URL}/complaints/${id}/status`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Status update failed.");
      setComplaints((items) => items.map((item) => item.complaint_id === id ? { ...item, status: data.status } : item));
    } catch (err) { setError(err.message); }
    finally { setUpdatingId(null); }
  };

  const assignDepartment = async (item) => {
    const department = (assignments[item.complaint_id] ?? item.assigned_to ?? item.recommended_department ?? "").trim();
    if (!department) { setError("Enter a department before saving the assignment."); return; }
    setUpdatingId(item.complaint_id); setError("");
    try {
      const response = await fetch(`${API_URL}/complaints/${item.complaint_id}/assign`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Department assignment failed.");
      setComplaints((items) => items.map((row) => row.complaint_id === item.complaint_id ? { ...row, assigned_to: data.assigned_to, status: data.status } : row));
    } catch (err) { setError(err.message); }
    finally { setUpdatingId(null); }
  };

  const trackComplaint = async (event) => {
    event.preventDefault(); setTrackingLoading(true); setTrackingError(""); setTrackedComplaint(null);
    try {
      const response = await fetch(`${API_URL}/track/${encodeURIComponent(trackingCode.trim())}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "No complaint found for this tracking code.");
      setTrackedComplaint(data);
    } catch (err) { setTrackingError(err.message); }
    finally { setTrackingLoading(false); }
  };

  return (
    <aside className="operations-panel" id="admin">
      <div className="operations-header"><div><span className="section-kicker">CIVICLENS / OPERATIONS</span><h2>Operations desk</h2><p>Review incoming reports and coordinate follow-up.</p></div><button className="refresh-button" type="button" onClick={fetchComplaints} title="Refresh reports"><RefreshCw size={16} /></button></div>

      <div className="metric-grid">
        <div className="metric-card"><span className="metric-icon blue"><FileMetricIcon /></span><strong>{summary.total}</strong><small>Total reports</small></div>
        <div className="metric-card"><span className="metric-icon amber"><Clock3 size={16} /></span><strong>{summary.open}</strong><small>Open reports</small></div>
        <div className="metric-card"><span className="metric-icon red"><AlertTriangle size={16} /></span><strong>{summary.high}</strong><small>High priority</small></div>
        <div className="metric-card"><span className="metric-icon violet"><Users size={16} /></span><strong>{summary.duplicates}</strong><small>Possible duplicates</small></div>
      </div>

      {error && <div className="panel-error"><AlertTriangle size={15} />{error}</div>}

      <div className="reports-toolbar"><div><span className="section-kicker">INCOMING REPORTS</span><h3>Complaint queue <span>{visibleComplaints.length}</span></h3></div><button className="refresh-text" type="button" onClick={fetchComplaints}><RefreshCw size={13} /> Refresh</button></div>
      <div className="search-row"><div className="search-box"><Search size={15} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reports…" /></div><div className="filter-box"><Filter size={14} /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status"><option>All</option>{STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}</select></div></div>

      {loading && <div className="panel-empty"><Activity size={19} />Loading complaint records…</div>}
      {!loading && !error && visibleComplaints.length === 0 && <div className="panel-empty"><FileText size={20} />No reports match this view.</div>}

      <div className="complaint-list">
        {visibleComplaints.map((complaint) => {
          const priority = (complaint.priority_level || "Unrated").toLowerCase();
          return <article className="complaint-card" key={complaint.complaint_id}>
            <div className="complaint-card-top"><div><span className="complaint-id">REPORT #{complaint.complaint_id}</span><h4>{complaint.predicted_category || complaint.category}</h4></div><span className={`priority-pill ${priority}`}>{complaint.priority_level || "Unrated"} priority</span></div>
            <p className="complaint-description">{complaint.description}</p>
            <div className="complaint-location"><MapPinned size={14} />{complaint.location}</div>
            {complaint.image_path && <a className="evidence-link" href={`${API_URL}${complaint.image_path}`} target="_blank" rel="noreferrer"><img className="complaint-photo" src={`${API_URL}${complaint.image_path}`} alt={`Evidence for report ${complaint.complaint_id}`} /><span>View submitted photograph <ArrowUpRight size={13} /></span></a>}
            {complaint.duplicate_of_id && <div className="duplicate-alert"><AlertTriangle size={14} /><span>Possible repeat of report #{complaint.duplicate_of_id}. This report remains separate.</span></div>}
            <details className="decision-details"><summary><SparklesSmall /> Decision-support details</summary><div className="decision-content"><p><b>Predicted category</b><span>{complaint.predicted_category || "Not analyzed"}</span></p><p><b>Priority reason</b><span>{complaint.priority_reason || "Not available"}</span></p><p><b>Recommended department</b><span>{complaint.recommended_department || "Not assigned"}</span></p><p><b>Assigned department</b><span>{complaint.assigned_to || "Not assigned"}</span></p>{Number(complaint.duplicate_count) > 0 && <p><b>Possible repeats linked</b><span>{complaint.duplicate_count}</span></p>}</div></details>
            <div className="admin-controls"><label htmlFor={`assign-${complaint.complaint_id}`}>Department assignment</label><div className="assignment-row"><input id={`assign-${complaint.complaint_id}`} value={assignments[complaint.complaint_id] ?? complaint.assigned_to ?? complaint.recommended_department ?? ""} onChange={(e) => setAssignments((old) => ({ ...old, [complaint.complaint_id]: e.target.value }))} placeholder="Enter department" /><button type="button" onClick={() => assignDepartment(complaint)} disabled={updatingId === complaint.complaint_id}>Save</button></div>
              <label htmlFor={`status-${complaint.complaint_id}`}>Workflow status</label><select id={`status-${complaint.complaint_id}`} value={complaint.status || "Reported"} disabled={updatingId === complaint.complaint_id} onChange={(e) => updateStatus(complaint.complaint_id, e.target.value)}>{STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}</select>
              {updatingId === complaint.complaint_id && <small className="saving-note">Saving changes…</small>}
            </div>
            <div className="complaint-card-footer"><span><Clock3 size={12} />{String(complaint.created_at || "").replace("T", " ").slice(0, 19)}</span>{complaint.tracking_code && <span className="tracking-mini">Code: {complaint.tracking_code}</span>}</div>
          </article>;
        })}
      </div>

      <ComplaintMap complaints={complaints} />

      <section className="citizen-tracking" id="tracking"><div className="panel-section-heading"><div><span className="section-kicker">CITIZEN SELF-SERVICE</span><h3>Track a report</h3></div><span className="tracking-icon"><ShieldCheck size={17} /></span></div><p>Enter the tracking code you received after submitting a complaint.</p>
        <form onSubmit={trackComplaint} className="tracking-form"><input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value.toUpperCase())} placeholder="e.g. CL-AB12CD" required /><button type="submit" disabled={trackingLoading}>{trackingLoading ? "Checking…" : "Track"}<ArrowUpRight size={15} /></button></form>
        {trackingError && <p className="tracking-error">{trackingError}</p>}
        {trackedComplaint && <div className="tracked-result"><div className="tracked-result-heading"><CheckCircle2 size={17} /><strong>Report found · #{trackedComplaint.complaint_id}</strong></div><p><b>Issue</b><span>{trackedComplaint.predicted_category || trackedComplaint.category}</span></p><p><b>Location</b><span>{trackedComplaint.location}</span></p><p><b>Current status</b><span className="status-value">{trackedComplaint.status}</span></p><p><b>Priority</b><span>{trackedComplaint.priority_level || "Not assigned"}</span></p><p><b>Department</b><span>{trackedComplaint.assigned_to || trackedComplaint.recommended_department || "Not assigned"}</span></p></div>}
      </section>
      <div className="operations-footer"><ShieldCheck size={14} /> Internal prototype view · Verify recommendations before action</div>
    </aside>
  );
}

function FileMetricIcon() { return <Activity size={16} />; }
function SparklesSmall() { return <span className="summary-spark">✦</span>; }

export default ComplaintsList;

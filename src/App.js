import React, { useEffect, useState, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

// 🔑 Replace with your Supabase keys
const supabaseUrl = "https://nzmgffnvzaignftzmcis.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56bWdmZm52emFpZ25mdHptY2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc5NDY4NzUsImV4cCI6MjA3MzUyMjg3NX0.8vMwbhXwxonMxcdVstPoxrTkvyLuUmJkQVBN9-QoGk8";
const supabase = createClient(supabaseUrl, supabaseKey);

export default function App() {
  const [session, setSession] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resetMode, setResetMode] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const emptyForm = {
    date: "",
    attendance_number: "",
    attendance_notes: "",
    kids_number: "",
    kids_notes: "",
    volunteer_meeting_number: "",
    volunteer_meeting_notes: "",
    worship_team_number: "",
    worship_team_notes: "",
    new_people_number: "",
    new_people_notes: "",
    hands_bibles_number: "",
    t_and_o_number: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);

  // Fetch data function
  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("attendance_records")
      .select("*")
      .order("date", { ascending: false });

    if (!error) setRecords(data);
    setLoading(false);
  }, []);

  // Auth
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    supabase.auth.onAuthStateChange((_event, session) => setSession(session));
  }, []);

  // Realtime updates
  useEffect(() => {
    if (session) {
      fetchData();
      const subscription = supabase
        .channel("attendance-changes")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "attendance_records" },
          fetchData
        )
        .subscribe();
      return () => supabase.removeChannel(subscription);
    }
  }, [session, fetchData]);

  async function handleLogin(e) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert("Login failed: " + error.message);
  }

  async function handleReset(e) {
    e.preventDefault();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) alert("Error sending reset email: " + error.message);
    else alert("Password reset email sent!");
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setRecords([]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const userId = session?.user?.id;
    if (!userId) {
      alert("You must be signed in.");
      return;
    }

    const cleanedData = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v === "" ? null : v])
    );
    cleanedData.created_by = userId;

    let result;
    if (editId) {
      result = await supabase
        .from("attendance_records")
        .update(cleanedData)
        .eq("id", editId);
    } else {
      result = await supabase.from("attendance_records").insert([cleanedData]);
    }

    if (result.error) {
      alert("Error saving data: " + result.error.message);
    } else {
      setForm(emptyForm);
      setEditId(null);
      fetchData();
    }
  }

  function handleSelectRecord(id) {
    const record = records.find((r) => r.id === id);
    if (!record) return;
    setForm({
      date: record.date ?? "",
      attendance_number: record.attendance_number ?? "",
      attendance_notes: record.attendance_notes ?? "",
      kids_number: record.kids_number ?? "",
      kids_notes: record.kids_notes ?? "",
      volunteer_meeting_number: record.volunteer_meeting_number ?? "",
      volunteer_meeting_notes: record.volunteer_meeting_notes ?? "",
      worship_team_number: record.worship_team_number ?? "",
      worship_team_notes: record.worship_team_notes ?? "",
      new_people_number: record.new_people_number ?? "",
      new_people_notes: record.new_people_notes ?? "",
      hands_bibles_number: record.hands_bibles_number ?? "",
      t_and_o_number: record.t_and_o_number ?? "",
    });
    setEditId(record.id);
  }

  function handleCancelEdit() {
    setForm(emptyForm);
    setEditId(null);
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    const { error } = await supabase.from("attendance_records").delete().eq("id", id);
    if (error) {
      alert("Error deleting record: " + error.message);
    } else {
      fetchData();
      if (editId === id) {
        setForm(emptyForm);
        setEditId(null);
      }
    }
  }

  if (!session) {
    return (
      <div style={{ padding: 20, maxWidth: 400, margin: "0 auto" }}>
        <h2>{resetMode ? "Reset Password" : "Login"}</h2>
        <form onSubmit={resetMode ? handleReset : handleLogin}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ width: "100%", marginBottom: 10 }}
          />
          {!resetMode && (
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ width: "100%", marginBottom: 10 }}
            />
          )}
          <button type="submit" style={{ width: "100%", marginBottom: 10 }}>
            {resetMode ? "Send Reset Email" : "Sign In"}
          </button>
        </form>
        {!resetMode && (
          <button
            onClick={() => setResetMode(true)}
            style={{ width: "100%", background: "none", color: "blue" }}
          >
            Forgot Password?
          </button>
        )}
        {resetMode && (
          <button onClick={() => setResetMode(false)} style={{ width: "100%" }}>
            Back to Login
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ padding: 20, maxWidth: 600, margin: "0 auto" }}>
      <h1>📊 Attendance Tracker</h1>
      <button onClick={handleLogout} style={{ marginBottom: 20 }}>
        Log out
      </button>

      {records.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <label>
            Select a date to edit:
            <select
              onChange={(e) => handleSelectRecord(Number(e.target.value))}
              style={{ marginLeft: 10 }}
            >
              <option value="">-- New Record --</option>
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.date}
                </option>
              ))}
            </select>
          </label>
          {editId && (
            <button onClick={handleCancelEdit} style={{ marginLeft: 10 }}>
              Cancel Edit
            </button>
          )}
        </div>
      )}

      <h2>{editId ? "Edit Record" : "Add Attendance Record"}</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="date"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
          required
          style={{ width: "100%", marginBottom: 12 }}
        />

        {/* Attendance */}
        <h3 style={{ background: "#e3f2fd", padding: 6, borderRadius: 8 }}>Attendance</h3>
        <input
          type="number"
          placeholder="Attendance number"
          value={form.attendance_number || ""}
          onChange={(e) => setForm({ ...form, attendance_number: e.target.value })}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <textarea
          placeholder="Attendance notes (one name per line)"
          value={form.attendance_notes || ""}
          onChange={(e) => setForm({ ...form, attendance_notes: e.target.value })}
          style={{ width: "100%", marginBottom: 12, minHeight: 60 }}
        />

        {/* Kids */}
        <h3 style={{ background: "#fff3e0", padding: 6, borderRadius: 8 }}>Kids</h3>
        <input
          type="number"
          placeholder="Kids number"
          value={form.kids_number || ""}
          onChange={(e) => setForm({ ...form, kids_number: e.target.value })}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <textarea
          placeholder="Kids notes (one name per line)"
          value={form.kids_notes || ""}
          onChange={(e) => setForm({ ...form, kids_notes: e.target.value })}
          style={{ width: "100%", marginBottom: 12, minHeight: 60 }}
        />

        {/* Volunteers */}
        <h3 style={{ background: "#f3e5f5", padding: 6, borderRadius: 8 }}>Volunteers</h3>
        <input
          type="number"
          placeholder="Volunteers number"
          value={form.volunteer_meeting_number || ""}
          onChange={(e) => setForm({ ...form, volunteer_meeting_number: e.target.value })}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <textarea
          placeholder="Volunteer meeting notes (one name per line)"
          value={form.volunteer_meeting_notes || ""}
          onChange={(e) => setForm({ ...form, volunteer_meeting_notes: e.target.value })}
          style={{ width: "100%", marginBottom: 12, minHeight: 60 }}
        />

        {/* Worship Team */}
        <h3 style={{ background: "#e8f5e9", padding: 6, borderRadius: 8 }}>Worship Team</h3>
        <input
          type="number"
          placeholder="Worship team number"
          value={form.worship_team_number || ""}
          onChange={(e) => setForm({ ...form, worship_team_number: e.target.value })}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <textarea
          placeholder="Worship team notes (one name per line)"
          value={form.worship_team_notes || ""}
          onChange={(e) => setForm({ ...form, worship_team_notes: e.target.value })}
          style={{ width: "100%", marginBottom: 12, minHeight: 60 }}
        />

        {/* New People */}
        <h3 style={{ background: "#fffde7", padding: 6, borderRadius: 8 }}>New People</h3>
        <input
          type="number"
          placeholder="New people number"
          value={form.new_people_number || ""}
          onChange={(e) => setForm({ ...form, new_people_number: e.target.value })}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <textarea
          placeholder="New people notes (one name per line)"
          value={form.new_people_notes || ""}
          onChange={(e) => setForm({ ...form, new_people_notes: e.target.value })}
          style={{ width: "100%", marginBottom: 12, minHeight: 60 }}
        />

        {/* Other */}
        <h3 style={{ background: "#fce4ec", padding: 6, borderRadius: 8 }}>Other</h3>
        <input
          type="number"
          placeholder="Hands/Bibles number"
          value={form.hands_bibles_number || ""}
          onChange={(e) => setForm({ ...form, hands_bibles_number: e.target.value })}
          style={{ width: "100%", marginBottom: 8 }}
        />
        <label style={{ display: "block", marginBottom: 4 }}>
          <b>T&O (₪)</b>
        </label>
        <input
          type="number"
          placeholder="T&O amount"
          value={form.t_and_o_number || ""}
          onChange={(e) => setForm({ ...form, t_and_o_number: e.target.value })}
          style={{ width: "100%", marginBottom: 12 }}
        />

        <button type="submit" style={{ width: "100%", background: "#4caf50", color: "white" }}>
          {editId ? "Update Record" : "Save Record"}
        </button>
      </form>

      <h2 style={{ marginTop: 30 }}>Attendance Records</h2>
      {loading && <p>Loading...</p>}
      {records.length === 0 && !loading && <p>No records yet.</p>}

      {records.map((r) => (
        <div
          key={r.id}
          style={{
            border: "1px solid #ccc",
            borderRadius: 8,
            marginBottom: 15,
            overflow: "hidden",
          }}
        >
          {/* Date */}
          <div style={{ background: "#cfd8dc", padding: 8 }}>
            <h3>{r.date}</h3>
          </div>

          {/* Attendance */}
          <div style={{ background: "#e3f2fd", padding: 8 }}>
            <p><b>Attendance:</b> {r.attendance_number}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>{r.attendance_notes}</pre>
          </div>

          {/* Kids */}
          <div style={{ background: "#fff3e0", padding: 8 }}>
            <p><b>Kids:</b> {r.kids_number}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>{r.kids_notes}</pre>
          </div>

          {/* Volunteers */}
          <div style={{ background: "#f3e5f5", padding: 8 }}>
            <p><b>Volunteers:</b> {r.volunteer_meeting_number}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>{r.volunteer_meeting_notes}</pre>
          </div>

          {/* Worship Team */}
          <div style={{ background: "#e8f5e9", padding: 8 }}>
            <p><b>Worship Team:</b> {r.worship_team_number}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>{r.worship_team_notes}</pre>
          </div>

          {/* New People */}
          <div style={{ background: "#fffde7", padding: 8 }}>
            <p><b>New People:</b> {r.new_people_number}</p>
            <pre style={{ whiteSpace: "pre-wrap" }}>{r.new_people_notes}</pre>
          </div>

          {/* Other */}
          <div style={{ background: "#fce4ec", padding: 8 }}>
            <p><b>Hands/Bibles:</b> {r.hands_bibles_number}</p>
            <p><b>T&O (₪):</b> {r.t_and_o_number}</p>
          </div>

          <button
            onClick={() => handleDelete(r.id)}
            style={{ margin: 10, background: "red", color: "white", width: "calc(100% - 20px)" }}
          >
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}

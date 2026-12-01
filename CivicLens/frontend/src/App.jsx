import { useState } from "react";
import {
  MapPin,
  Upload,
  FileText,
  Send,
  ShieldCheck,
  Camera,
  X,
} from "lucide-react";
import "./App.css";

function App() {
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [image, setImage] = useState(null);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!description.trim() || !category || !location.trim()) {
      setMessage("Please complete all required fields.");
      return;
    }

    setIsSubmitting(true);
    setMessage("Submitting complaint...");

    try {
      const response = await fetch("http://127.0.0.1:8000/complaints", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          category: category,
          description: description,
          location: location,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit complaint.");
      }

      const data = await response.json();

      setMessage(data.message || "Complaint submitted successfully!");

      // Reset form after successful submission
      setDescription("");
      setCategory("");
      setLocation("");
      setImage(null);
    } catch (error) {
      console.error("Submission error:", error);
      setMessage(
        "Unable to connect to the backend. Please check if the server is running."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <MapPin size={23} />
          </div>
          <div>
            <h2>CivicLens</h2>
            <p>Civic Issue Intelligence</p>
          </div>
        </div>

        <div className="sidebar-section">
          <p className="sidebar-label">MENU</p>
          <div className="nav-item active">
            <FileText size={18} />
            <span>Report an Issue</span>
          </div>
        </div>

        <div className="sidebar-bottom">
          <ShieldCheck size={18} />
          <div>
            <p>Community First</p>
            <span>Building better cities together</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">Citizen Portal / Report</p>
            <h1>Report a Civic Issue</h1>
          </div>
          <div className="topbar-badge">
            <span className="status-dot"></span>
            Citizen Portal
          </div>
        </header>

        <section className="welcome-section">
          <div>
            <h2>Make your neighbourhood better.</h2>
            <p>
              Report an issue in your area. Your report helps identify
              problems and support timely civic action.
            </p>
          </div>
        </section>

        <section className="form-card">
          <div className="form-heading">
            <div className="form-heading-icon">
              <FileText size={20} />
            </div>
            <div>
              <h3>Complaint Details</h3>
              <p>Provide the information needed to identify the issue.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Issue Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Select an issue category</option>
                <option value="Pothole">Pothole</option>
                <option value="Garbage">Garbage Accumulation</option>
                <option value="Streetlight">Damaged Streetlight</option>
                <option value="Drainage">Drainage Blockage</option>
                <option value="Water Leakage">Water Leakage</option>
              </select>
            </div>

            <div className="form-group">
              <label>Issue Description *</label>
              <textarea
                placeholder="Describe the civic issue and how it affects the area..."
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <span className="field-hint">
                A clear description helps identify the issue.
              </span>
            </div>

            <div className="form-group">
              <label>
                <MapPin size={16} className="label-icon" />
                Issue Location *
              </label>
              <input
                type="text"
                placeholder="Enter street, area or location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <span className="field-hint">
                Location input will be connected to map/GPS functionality later.
              </span>
            </div>

            <div className="form-group">
              <label>
                <Camera size={16} className="label-icon" />
                Upload Photograph
              </label>

              <div className="upload-box">
                <input
                  type="file"
                  accept="image/*"
                  id="image-upload"
                  onChange={handleImageChange}
                  hidden
                />

                {image ? (
                  <div className="uploaded-file">
                    <Camera size={20} />
                    <span>{image.name}</span>
                    <button
                      type="button"
                      className="remove-image"
                      onClick={() => setImage(null)}
                      aria-label="Remove image"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <label htmlFor="image-upload" className="upload-label">
                    <div className="upload-icon">
                      <Upload size={22} />
                    </div>
                    <p>
                      <span>Click to upload</span> a photograph
                    </p>
                    <small>Image files only</small>
                  </label>
                )}
              </div>
            </div>

            {message && <div className="form-message">{message}</div>}

            <div className="form-footer">
              <span className="required-note">
                * Required fields
              </span>

              <button
                type="submit"
                className="submit-button"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Submitting..." : "Submit Report"}
                <Send size={17} />
              </button>
            </div>
          </form>
        </section>

        <footer className="page-footer">
          CivicLens · AI-Powered Civic Issue Intelligence Platform
        </footer>
      </main>
    </div>
  );
}

export default App;
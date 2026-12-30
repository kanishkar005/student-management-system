const form = document.getElementById("studentForm");
const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");
const statusMessage = document.getElementById("statusMessage");

const fields = {
  studentName: {
    input: document.getElementById("studentName"),
    error: document.getElementById("studentNameError"),
  },
  registerNumber: {
    input: document.getElementById("registerNumber"),
    error: document.getElementById("registerNumberError"),
  },
  department: {
    input: document.getElementById("department"),
    error: document.getElementById("departmentError"),
  },
  email: {
    input: document.getElementById("email"),
    error: document.getElementById("emailError"),
  },
  phoneNumber: {
    input: document.getElementById("phoneNumber"),
    error: document.getElementById("phoneNumberError"),
  },
};

function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
  statusMessage.hidden = false;
}

function hideStatus() {
  statusMessage.hidden = true;
  statusMessage.textContent = "";
  statusMessage.className = "status-message";
}

function setFieldError(fieldName, message) {
  const field = fields[fieldName];
  if (!field) return;
  field.error.textContent = message;
  field.input.classList.toggle("invalid", Boolean(message));
}

function clearAllErrors() {
  Object.keys(fields).forEach((name) => setFieldError(name, ""));
}

function validateForm() {
  clearAllErrors();

  const values = {
    studentName: fields.studentName.input.value.trim(),
    registerNumber: fields.registerNumber.input.value.trim(),
    department: fields.department.input.value.trim(),
    email: fields.email.input.value.trim(),
    phoneNumber: fields.phoneNumber.input.value.trim(),
  };

  let isValid = true;

  if (!values.studentName) {
    setFieldError("studentName", "Student Name is required.");
    isValid = false;
  } else if (values.studentName.length < 2) {
    setFieldError(
      "studentName",
      "Student Name must be at least 2 characters long."
    );
    isValid = false;
  }

  if (!values.registerNumber) {
    setFieldError("registerNumber", "Register Number is required.");
    isValid = false;
  } else if (!/^[A-Za-z0-9-]+$/.test(values.registerNumber)) {
    setFieldError(
      "registerNumber",
      "Use only letters, numbers, and hyphens (e.g., CS2026-001)."
    );
    isValid = false;
  }

  if (!values.department) {
    setFieldError("department", "Please select a department.");
    isValid = false;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!values.email) {
    setFieldError("email", "Email is required.");
    isValid = false;
  } else if (!emailPattern.test(values.email)) {
    setFieldError("email", "Please enter a valid email address.");
    isValid = false;
  }

  const digitsOnly = values.phoneNumber.replace(/[\s\-()+]/g, "");
  if (!values.phoneNumber) {
    setFieldError("phoneNumber", "Phone Number is required.");
    isValid = false;
  } else if (!/^\d{7,15}$/.test(digitsOnly)) {
    setFieldError(
      "phoneNumber",
      "Please enter a valid phone number (7 to 15 digits)."
    );
    isValid = false;
  }

  return { isValid, values };
}

// Clear a field's error as the user edits it
Object.keys(fields).forEach((name) => {
  fields[name].input.addEventListener("input", () => {
    setFieldError(name, "");
  });
});

resetBtn.addEventListener("click", () => {
  clearAllErrors();
  hideStatus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideStatus();

  const { isValid, values } = validateForm();
  if (!isValid) {
    showStatus("Please fix the highlighted errors and try again.", "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Saving...";

  try {
    const response = await fetch("/api/students", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(values),
    });

    const result = await response.json();

    if (!response.ok) {
      if (result.errors) {
        Object.entries(result.errors).forEach(([fieldName, message]) => {
          setFieldError(fieldName, message);
        });
      }
      showStatus(
        result.message || "Could not save the student record. Please try again.",
        "error"
      );
      return;
    }

    showStatus(
      "Student registered successfully! You can view the record on the Dashboard.",
      "success"
    );
    form.reset();
    clearAllErrors();
  } catch (error) {
    console.error("Form submission error:", error);
    showStatus(
      "Unable to reach the backend server. Make sure the Node.js server is running.",
      "error"
    );
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Register Student";
  }
});

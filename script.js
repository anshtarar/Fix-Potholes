const identityPanel = document.querySelector("#identityPanel");
const reportWorkspace = document.querySelector("#reportWorkspace");
const emailForm = document.querySelector("#emailForm");
const userEmailInput = document.querySelector("#userEmail");
const reporterEmail = document.querySelector("#reporterEmail");
const changeEmailButton = document.querySelector("#changeEmailButton");
const openCameraButton = document.querySelector("#openCameraButton");
const captureButton = document.querySelector("#captureButton");
const retakeButton = document.querySelector("#retakeButton");
const cameraFeed = document.querySelector("#cameraFeed");
const photoCanvas = document.querySelector("#photoCanvas");
const photoPreview = document.querySelector("#photoPreview");
const mediaEmpty = document.querySelector("#mediaEmpty");
const finalImage = document.querySelector("#finalImage");
const imagePlaceholder = document.querySelector("#imagePlaceholder");
const reportImageWrap = document.querySelector(".report-image-wrap");
const locationText = document.querySelector("#locationText");
const mapLink = document.querySelector("#mapLink");
const authorityEmail = document.querySelector("#authorityEmail");
const notes = document.querySelector("#notes");
const sendReportButton = document.querySelector("#sendReportButton");
const downloadImageButton = document.querySelector("#downloadImageButton");
const statusLine = document.querySelector("#statusLine");

const state = {
  userEmail: "",
  stream: null,
  photoDataUrl: "",
  reportDataUrl: "",
  reportBlob: null,
  location: null,
  locationLabel: "Location not available yet"
};

emailForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  state.userEmail = userEmailInput.value.trim();
  reporterEmail.textContent = state.userEmail;
  identityPanel.classList.add("is-hidden");
  reportWorkspace.classList.remove("is-hidden");
  await requestLocation();
});

changeEmailButton.addEventListener("click", () => {
  stopCamera();
  reportWorkspace.classList.add("is-hidden");
  identityPanel.classList.remove("is-hidden");
  userEmailInput.focus();
});

openCameraButton.addEventListener("click", openCamera);
captureButton.addEventListener("click", capturePhoto);
retakeButton.addEventListener("click", retakePhoto);
sendReportButton.addEventListener("click", prepareEmail);
downloadImageButton.addEventListener("click", downloadReportImage);
notes.addEventListener("input", refreshReportImage);
authorityEmail.addEventListener("input", () => setStatus(""));

document.querySelectorAll("input[name='dangerLevel']").forEach((input) => {
  input.addEventListener("change", refreshReportImage);
});

async function openCamera() {
  setStatus("Opening camera...");

  try {
    stopCamera();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1600 },
        height: { ideal: 1200 }
      }
    });

    state.stream = stream;
    cameraFeed.srcObject = stream;
    cameraFeed.classList.remove("is-hidden");
    photoPreview.classList.add("is-hidden");
    mediaEmpty.classList.add("is-hidden");
    captureButton.disabled = false;
    retakeButton.disabled = true;
    setStatus("Camera ready.");
  } catch (error) {
    setStatus("Camera permission was blocked or no camera was found.");
  }
}

function capturePhoto() {
  if (!state.stream || !cameraFeed.videoWidth) {
    setStatus("Camera is not ready yet.");
    return;
  }

  const width = cameraFeed.videoWidth;
  const height = cameraFeed.videoHeight;
  photoCanvas.width = width;
  photoCanvas.height = height;
  const context = photoCanvas.getContext("2d");
  context.drawImage(cameraFeed, 0, 0, width, height);
  state.photoDataUrl = photoCanvas.toDataURL("image/jpeg", 0.92);

  photoPreview.src = state.photoDataUrl;
  photoPreview.classList.remove("is-hidden");
  cameraFeed.classList.add("is-hidden");
  captureButton.disabled = true;
  retakeButton.disabled = false;
  sendReportButton.disabled = false;
  downloadImageButton.disabled = false;
  stopCamera();
  refreshReportImage();
  setStatus("Photo captured.");
}

function retakePhoto() {
  state.photoDataUrl = "";
  state.reportDataUrl = "";
  state.reportBlob = null;
  finalImage.removeAttribute("src");
  reportImageWrap.classList.remove("has-image");
  imagePlaceholder.classList.remove("is-hidden");
  sendReportButton.disabled = true;
  downloadImageButton.disabled = true;
  openCamera();
}

async function requestLocation() {
  if (!("geolocation" in navigator)) {
    state.locationLabel = "Geolocation is not supported by this browser.";
    updateLocationView();
    return;
  }

  setStatus("Requesting location permission...");

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude, accuracy } = position.coords;
      state.location = {
        latitude,
        longitude,
        accuracy: Math.round(accuracy)
      };
      state.locationLabel = `Lat ${latitude.toFixed(6)}, Lon ${longitude.toFixed(6)}; accuracy about ${Math.round(accuracy)} m`;
      updateLocationView();
      setStatus("Location detected.");
      await reverseGeocode(latitude, longitude);
      refreshReportImage();
    },
    () => {
      state.locationLabel = "Location permission was blocked.";
      updateLocationView();
      setStatus("Location permission was blocked.");
      refreshReportImage();
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000
    }
  );
}

async function reverseGeocode(latitude, longitude) {
  try {
    const params = new URLSearchParams({
      format: "jsonv2",
      lat: String(latitude),
      lon: String(longitude),
      zoom: "18",
      addressdetails: "1"
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`);

    if (!response.ok) {
      return;
    }

    const data = await response.json();
    if (data.display_name) {
      state.locationLabel = `${data.display_name} (${latitude.toFixed(6)}, ${longitude.toFixed(6)}; accuracy about ${state.location.accuracy} m)`;
      updateLocationView();
    }
  } catch (error) {
    updateLocationView();
  }
}

function updateLocationView() {
  locationText.textContent = state.locationLabel;

  if (state.location) {
    const { latitude, longitude } = state.location;
    mapLink.href = `https://www.google.com/maps?q=${latitude},${longitude}`;
    mapLink.classList.remove("is-hidden");
  } else {
    mapLink.classList.add("is-hidden");
  }
}

async function refreshReportImage() {
  if (!state.photoDataUrl) {
    return;
  }

  const dangerLevel = getDangerLevel();
  const image = await loadImage(state.photoDataUrl);
  const reportCanvas = document.createElement("canvas");
  const maxWidth = 1400;
  const scale = Math.min(1, maxWidth / image.naturalWidth);
  const photoWidth = Math.round(image.naturalWidth * scale);
  const photoHeight = Math.round(image.naturalHeight * scale);
  const footerHeight = Math.max(220, Math.round(photoWidth * 0.18));
  reportCanvas.width = photoWidth;
  reportCanvas.height = photoHeight + footerHeight;

  const context = reportCanvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, reportCanvas.width, reportCanvas.height);
  context.drawImage(image, 0, 0, photoWidth, photoHeight);

  context.fillStyle = "#17201b";
  context.fillRect(0, photoHeight, photoWidth, footerHeight);
  context.fillStyle = getDangerColor(dangerLevel);
  context.fillRect(0, photoHeight, 18, footerHeight);

  const padding = 36;
  let cursorY = photoHeight + 44;
  context.fillStyle = "#ffffff";
  context.font = "700 36px Arial";
  context.fillText(`Danger level: ${dangerLevel}`, padding, cursorY);

  cursorY += 42;
  context.font = "500 24px Arial";
  cursorY = wrapText(context, state.locationLabel, padding, cursorY, photoWidth - padding * 2, 31);

  cursorY += 10;
  context.fillStyle = "#cad7d0";
  context.font = "500 22px Arial";
  const reporter = `Reported by ${state.userEmail}`;
  context.fillText(reporter, padding, Math.min(cursorY, reportCanvas.height - 34));

  state.reportDataUrl = reportCanvas.toDataURL("image/jpeg", 0.92);
  state.reportBlob = await canvasToBlob(reportCanvas);
  finalImage.src = state.reportDataUrl;
  reportImageWrap.classList.add("has-image");
  imagePlaceholder.classList.add("is-hidden");
}

function getDangerLevel() {
  return document.querySelector("input[name='dangerLevel']:checked").value;
}

function getDangerColor(level) {
  if (level === "High") {
    return "#a6343f";
  }

  if (level === "Medium") {
    return "#cf6f1f";
  }

  return "#1f6f55";
}

function wrapText(context, text, x, y, maxWidth, lineHeight) {
  const words = text.split(/\s+/);
  let line = "";
  let currentY = y;

  words.forEach((word) => {
    const testLine = line ? `${line} ${word}` : word;
    const metrics = context.measureText(testLine);

    if (metrics.width > maxWidth && line) {
      context.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  });

  if (line) {
    context.fillText(line, x, currentY);
    currentY += lineHeight;
  }

  return currentY;
}

async function prepareEmail() {
  if (!state.reportDataUrl) {
    await refreshReportImage();
  }

  if (!state.reportDataUrl) {
    setStatus("Capture a pothole photo first.");
    return;
  }

  const recipient = authorityEmail.value.trim();
  if (!recipient) {
    authorityEmail.focus();
    setStatus("Enter the responsible authority email address.");
    return;
  }

  downloadReportImage();

  const dangerLevel = getDangerLevel();
  const subject = encodeURIComponent(`Pothole report - ${dangerLevel} danger level`);
  const body = encodeURIComponent(buildEmailBody());
  window.location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
  setStatus("Email draft opened. Attach the downloaded report image before sending.");
}

function buildEmailBody() {
  const dangerLevel = getDangerLevel();
  const mapUrl = state.location
    ? `https://www.google.com/maps?q=${state.location.latitude},${state.location.longitude}`
    : "Location map unavailable";
  const noteText = notes.value.trim() || "No extra notes.";

  return [
    "Dear Authority,",
    "",
    "Please inspect and repair the pothole reported below.",
    "",
    `Reporter email: ${state.userEmail}`,
    `Danger level: ${dangerLevel}`,
    `Location: ${state.locationLabel}`,
    `Map: ${mapUrl}`,
    `Notes: ${noteText}`,
    "",
    "A report image has been downloaded from the app. Please attach it to this email before sending.",
    "",
    "Regards"
  ].join("\n");
}

function downloadReportImage() {
  if (!state.reportDataUrl) {
    return;
  }

  const link = document.createElement("a");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  link.href = state.reportDataUrl;
  link.download = `pothole-report-${timestamp}.jpg`;
  document.body.append(link);
  link.click();
  link.remove();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
  });
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }

  cameraFeed.srcObject = null;
}

function setStatus(message) {
  statusLine.textContent = message;
}

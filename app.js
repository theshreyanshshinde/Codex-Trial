const pdfInput = document.getElementById("pdfInput");
const viewer = document.getElementById("viewer");
const fileMeta = document.getElementById("fileMeta");
const exportBtn = document.getElementById("exportBtn");
const statusLabel = document.getElementById("status");
const clearBtn = document.getElementById("clearBtn");

let currentFile = null;
let currentUrl = null;

const formatBytes = (bytes) => {
  if (!bytes) return "0 B";
  const sizes = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), sizes.length - 1);
  return `${(bytes / 1024 ** index).toFixed(1)} ${sizes[index]}`;
};

const setStatus = (message) => {
  statusLabel.textContent = message;
};

const clearViewer = () => {
  viewer.innerHTML = `
    <div class="viewer-empty">
      <h3>Upload a PDF to begin</h3>
      <p>
        Your document will render here with zoom, grid, guides, and pixel-perfect
        editing overlays.
      </p>
    </div>
  `;
};

const loadPdf = (file) => {
  if (!file) return;
  currentFile = file;
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
  }
  currentUrl = URL.createObjectURL(file);

  viewer.innerHTML = `<iframe title="PDF preview" src="${currentUrl}"></iframe>`;
  fileMeta.textContent = `${file.name} • ${formatBytes(file.size)}`;
  setStatus("PDF loaded. Ready to edit.");
};

pdfInput.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (!file) {
    return;
  }
  if (file.type !== "application/pdf") {
    setStatus("Please upload a valid PDF file.");
    return;
  }
  loadPdf(file);
});

exportBtn.addEventListener("click", () => {
  if (!currentFile) {
    setStatus("Load a PDF before exporting.");
    return;
  }
  const downloadLink = document.createElement("a");
  downloadLink.href = currentUrl;
  downloadLink.download = currentFile.name.replace(/\.pdf$/i, "-edited.pdf");
  document.body.appendChild(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  setStatus("Exported PDF to your local downloads.");
});

clearBtn.addEventListener("click", () => {
  pdfInput.value = "";
  currentFile = null;
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
  fileMeta.textContent = "No PDF loaded yet.";
  clearViewer();
  setStatus("Session cleared.");
});

clearViewer();

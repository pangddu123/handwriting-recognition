(function() {
    var uploadZone = document.getElementById("uploadZone");
    var fileInput = document.getElementById("fileInput");
    var progressSection = document.getElementById("progressSection");
    var progressFill = document.getElementById("progressFill");
    var progressText = document.getElementById("progressText");
    var progressLabel = document.getElementById("progressLabel");
    var resultSection = document.getElementById("resultSection");
    var charPanel = document.getElementById("charPanel");
    var charList = document.getElementById("charList");
    var charCount = document.getElementById("charCount");
    var actionsBar = document.getElementById("actionsBar");
    var statsText = document.getElementById("statsText");
    var btnImport = document.getElementById("btnImport");
    var importResult = document.getElementById("importResult");
    var previewCanvas = document.getElementById("previewCanvas");
    var overlay = document.getElementById("overlay");
    var conflictDialog = document.getElementById("conflictDialog");
    var conflictChars = document.getElementById("conflictChars");
    var btnOverwrite = document.getElementById("btnOverwrite");
    var btnKeep = document.getElementById("btnKeep");

    var currentResultId = null;
    var currentChars = [];
    var currentImageSize = null;
    var currentImageSrc = null;

    uploadZone.addEventListener("click", function() { fileInput.click(); });

    uploadZone.addEventListener("dragover", function(e) {
        e.preventDefault();
        uploadZone.classList.add("dragover");
    });

    uploadZone.addEventListener("dragleave", function() {
        uploadZone.classList.remove("dragover");
    });

    uploadZone.addEventListener("drop", function(e) {
        e.preventDefault();
        uploadZone.classList.remove("dragover");
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener("change", function() {
        if (fileInput.files.length > 0) {
            handleFile(fileInput.files[0]);
        }
    });

    function handleFile(file) {
        if (!file.type.match("image.*")) {
            alert("请上传图片文件（JPG/PNG）");
            return;
        }

        progressSection.style.display = "block";
        resultSection.style.display = "none";
        actionsBar.style.display = "none";
        importResult.style.display = "none";
        setProgress(20, "上传文件中...");

        var formData = new FormData();
        formData.append("file", file);

        fetch("/api/ocr/upload", {
            method: "POST",
            body: formData
        })
        .then(function(res) { return res.json(); })
        .then(function(data) {
            if (data.error) {
                alert(data.error);
                progressSection.style.display = "none";
                return;
            }
            setProgress(100, "处理完成！");
            currentResultId = data.result_id;
            currentChars = data.chars;
            currentImageSize = data.image_size;

            currentImageSrc = URL.createObjectURL(file);
            setTimeout(function() {
                progressSection.style.display = "none";
                showResults();
            }, 500);
        })
        .catch(function(err) {
            alert("上传失败: " + err.message);
            progressSection.style.display = "none";
        });
    }

    function setProgress(pct, label) {
        progressFill.style.width = pct + "%";
        progressText.textContent = pct + "%";
        if (label) progressLabel.textContent = label;
    }

    function showResults() {
        resultSection.style.display = "block";
        actionsBar.style.display = "block";
        renderPreview();
        renderCharList();
        updateStats();
    }

    function renderPreview() {
        var img = new Image();
        img.onload = function() {
            var maxW = previewCanvas.parentElement.clientWidth - 32;
            var scale = maxW / img.width;
            if (scale > 1) scale = 1;
            previewCanvas.width = img.width * scale;
            previewCanvas.height = img.height * scale;
            var ctx = previewCanvas.getContext("2d");
            ctx.drawImage(img, 0, 0, previewCanvas.width, previewCanvas.height);

            ctx.strokeStyle = "#4caf50";
            ctx.lineWidth = 2;
            ctx.font = "14px sans-serif";
            ctx.fillStyle = "#f44336";

            currentChars.forEach(function(ch, idx) {
                if (ch.deleted) return;
                var rect = ch.rect;
                ctx.strokeRect(
                    rect.x * scale, rect.y * scale,
                    rect.w * scale, rect.h * scale
                );
                ctx.fillText(
                    ch.text,
                    rect.x * scale,
                    rect.y * scale - 4
                );
            });
        };
        img.src = currentImageSrc;
    }

    function renderCharList() {
        charList.innerHTML = "";
        var activeChars = currentChars.filter(function(c) { return !c.deleted; });
        charCount.textContent = activeChars.length;

        currentChars.forEach(function(ch, idx) {
            if (ch.deleted) return;

            var item = document.createElement("div");
            item.className = "char-item";

            var info = document.createElement("div");
            info.className = "char-info";

            var textSpan = document.createElement("span");
            textSpan.className = "char-text";
            textSpan.textContent = ch.text;

            var confSpan = document.createElement("span");
            confSpan.className = "char-conf";
            confSpan.textContent = " " + (ch.confidence * 100).toFixed(1) + "%";

            info.appendChild(textSpan);
            info.appendChild(confSpan);

            var actions = document.createElement("div");
            actions.className = "char-actions";

            var editBtn = document.createElement("button");
            editBtn.className = "btn-edit";
            editBtn.textContent = "改";
            editBtn.addEventListener("click", function() {
                var newText = prompt("修正识别结果:", ch.text);
                if (newText && newText.length === 1) {
                    updateChar(idx, newText);
                }
            });

            var delBtn = document.createElement("button");
            delBtn.className = "btn-del";
            delBtn.textContent = "删";
            delBtn.addEventListener("click", function() {
                deleteChar(idx);
            });

            actions.appendChild(editBtn);
            actions.appendChild(delBtn);

            item.appendChild(info);
            item.appendChild(actions);
            charList.appendChild(item);
        });
    }

    function updateChar(idx, newText) {
        fetch("/api/ocr/update/" + currentResultId + "/" + idx, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: newText })
        })
        .then(function(res) { return res.json(); })
        .then(function() {
            currentChars[idx].text = newText;
            renderCharList();
            renderPreview();
            updateStats();
        });
    }

    function deleteChar(idx) {
        fetch("/api/ocr/update/" + currentResultId + "/" + idx, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ deleted: true })
        })
        .then(function(res) { return res.json(); })
        .then(function() {
            currentChars[idx].deleted = true;
            renderCharList();
            renderPreview();
            updateStats();
        });
    }

    function updateStats() {
        var active = currentChars.filter(function(c) { return !c.deleted; });
        var unique = {};
        active.forEach(function(c) {
            if (c.text.length === 1) unique[c.text] = true;
        });
        statsText.textContent = "待导入 " + Object.keys(unique).length + " 个不同汉字（共 " + active.length + " 个检测结果）";
    }

    btnImport.addEventListener("click", function() {
        btnImport.disabled = true;
        btnImport.textContent = "导入中...";

        var selectedIndices = [];
        currentChars.forEach(function(c, i) {
            if (!c.deleted) selectedIndices.push(i);
        });

        fetch("/api/font/list")
            .then(function(res) { return res.json(); })
            .then(function(data) {
                var existing = {};
                data.chars.forEach(function(c) { existing[c] = true; });
                var conflicts = [];
                currentChars.forEach(function(c) {
                    if (!c.deleted && c.text.length === 1 && existing[c.text]) {
                        if (conflicts.indexOf(c.text) === -1) conflicts.push(c.text);
                    }
                });

                if (conflicts.length > 0) {
                    showConflictDialog(conflicts, selectedIndices);
                } else {
                    doImport(selectedIndices, false);
                }
            })
            .catch(function() {
                doImport(selectedIndices, false);
            });
    });

    function showConflictDialog(conflicts, indices) {
        conflictChars.textContent = "以下字符已有采集数据: " + conflicts.join(" ");
        overlay.style.display = "block";
        conflictDialog.style.display = "block";

        btnOverwrite.onclick = function() {
            overlay.style.display = "none";
            conflictDialog.style.display = "none";
            doImport(indices, true);
        };
        btnKeep.onclick = function() {
            overlay.style.display = "none";
            conflictDialog.style.display = "none";
            doImport(indices, false);
        };
    }

    function doImport(indices, overwrite) {
        fetch("/api/ocr/import/" + currentResultId, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                overwrite: overwrite,
                selected_indices: indices
            })
        })
        .then(function(res) { return res.json(); })
        .then(function(data) {
            importResult.style.display = "block";
            var html = "<p>成功导入: " + data.imported_count + " 个字</p>";
            if (data.imported.length > 0) {
                html += "<p>已导入: " + data.imported.join(" ") + "</p>";
            }
            if (data.skipped.length > 0) {
                html += "<p style='color:#ff9800'>跳过(多字符): " + data.skipped.join(" ") + "</p>";
            }
            if (data.errors.length > 0) {
                html += "<p style='color:#f44336'>错误: " + data.errors.join(", ") + "</p>";
            }
            importResult.innerHTML = html;
            btnImport.textContent = "导入完成";
        })
        .catch(function(err) {
            alert("导入失败: " + err.message);
            btnImport.disabled = false;
            btnImport.textContent = "批量导入字体库";
        });
    }
})();

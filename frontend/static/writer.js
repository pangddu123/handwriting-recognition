(function () {
    function init() {
        loadTemplates();
    }

    function loadTemplates() {
        fetch("/api/template/list")
            .then(function (r) { return r.json(); })
            .then(function (data) {
                var select = document.getElementById("template-name");
                select.innerHTML = "";
                (data.templates || []).forEach(function (t) {
                    var opt = document.createElement("option");
                    opt.value = t.filename;
                    opt.textContent = t.name + " (" + t.field_count + "个字段)";
                    select.appendChild(opt);
                });
                select.onchange = loadTemplateFields;
                if (select.options.length > 0) {
                    loadTemplateFields();
                }
            });
    }

    function loadTemplateFields() {
        var select = document.getElementById("template-name");
        var name = select.value;
        if (!name) return;

        fetch("/api/template/get/" + name)
            .then(function (r) { return r.json(); })
            .then(function (data) {
                var template = data.template || data;
                var container = document.getElementById("fields-container");
                container.innerHTML = "";
                (template.fields || []).forEach(function (field) {
                    var group = document.createElement("div");
                    group.className = "form-group";
                    var label = document.createElement("label");
                    label.textContent = field.name;
                    group.appendChild(label);

                    var input;
                    if (field.height > 10) {
                        input = document.createElement("textarea");
                    } else {
                        input = document.createElement("input");
                        input.type = "text";
                    }
                    input.id = "field-" + field.name;
                    input.placeholder = field.name;
                    group.appendChild(input);
                    container.appendChild(group);
                });
            });
    }

    function getContent() {
        var content = {};
        var container = document.getElementById("fields-container");
        var groups = container.querySelectorAll(".form-group");
        groups.forEach(function (group) {
            var label = group.querySelector("label");
            var input = group.querySelector("input, textarea");
            if (label && input) {
                content[label.textContent] = input.value;
            }
        });
        return content;
    }

    window.previewGcode = function () {
        var templateName = document.getElementById("template-name").value;
        if (!templateName) { alert("请先选择模板"); return; }
        var content = getContent();

        fetch("/api/gcode/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ template_name: templateName, content: content })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("预览失败: " + result.error); return; }
                showResult(result, false);
            });
    };

    window.generateGcode = function () {
        var templateName = document.getElementById("template-name").value;
        if (!templateName) { alert("请先选择模板"); return; }
        var content = getContent();

        fetch("/api/gcode/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ template_name: templateName, content: content })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("生成失败: " + result.error); return; }
                showResult(result, true);
            });
    };

    window.generateCalibration = function () {
        fetch("/api/gcode/calibration", {
            method: "POST"
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("生成失败: " + result.error); return; }
                var panel = document.getElementById("result-panel");
                panel.classList.add("show");
                document.getElementById("result-info").innerHTML =
                    '<div class="result-item"><div class="result-value success">Z轴校准G-code已生成</div></div>';
                document.getElementById("gcode-preview").innerHTML =
                    '<div class="preview-box">' + escapeHtml(result.gcode_preview) + '</div>';
                document.getElementById("download-action").style.display = "none";
            });
    };

    function showResult(result, withDownload) {
        var panel = document.getElementById("result-panel");
        panel.classList.add("show");

        var infoHtml = "";
        infoHtml += '<div class="result-item"><span class="result-label">总字数：</span><span class="result-value">' + result.total_chars + '</span></div>';
        infoHtml += '<div class="result-item"><span class="result-label">可书写：</span><span class="result-value success">' + result.written_chars + '</span></div>';

        if (result.missing_chars && result.missing_chars.length > 0) {
            infoHtml += '<div class="result-item"><span class="result-label">未采集字：</span><span class="result-value warning">' +
                result.missing_chars.join(" ") + '</span></div>';
            infoHtml += '<div class="result-item"><span class="warning">请先在"字体采集"中采集这些字的样本</span></div>';
        }

        if (result.truncated_fields && result.truncated_fields.length > 0) {
            infoHtml += '<div class="result-item"><span class="result-label">内容被截断的字段：</span><span class="result-value warning">' +
                result.truncated_fields.join("、") + '</span></div>';
        }

        infoHtml += '<div class="result-item"><span class="result-label">硬件配置：</span><span class="result-value">' +
            (result.hardware || "默认") + '</span></div>';

        document.getElementById("result-info").innerHTML = infoHtml;

        if (result.gcode_preview) {
            document.getElementById("gcode-preview").innerHTML =
                '<div class="preview-box">' + escapeHtml(result.gcode_preview) + '</div>';
        }

        if (withDownload && result.filename) {
            var downloadAction = document.getElementById("download-action");
            downloadAction.style.display = "flex";
            var link = document.getElementById("download-link");
            link.href = "/api/gcode/download/" + result.filename;
        } else {
            document.getElementById("download-action").style.display = "none";
        }
    }

    function escapeHtml(str) {
        var div = document.createElement("div");
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    init();
})();

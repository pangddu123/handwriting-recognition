(function () {
    var templateFields = [];
    var batchPages = [];
    var currentBatchIndex = 0;
    var batchResult = null;

    function init() {
        loadTemplates();
        loadGcodeFiles();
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
                select.onchange = onTemplateChange;
                if (select.options.length > 0) {
                    onTemplateChange();
                }
            });
    }

    function onTemplateChange() {
        var name = document.getElementById("template-name").value;
        if (!name) return;
        fetch("/api/template/get/" + name)
            .then(function (r) { return r.json(); })
            .then(function (data) {
                var template = data.template || data;
                templateFields = template.fields || [];
                renderSingleFields();
                renderBatchCurrentPage();
            });
    }

    function renderFieldsInto(containerId, fieldValues) {
        var container = document.getElementById(containerId);
        container.innerHTML = "";
        templateFields.forEach(function (field) {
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
            input.setAttribute("data-field", field.name);
            input.placeholder = field.name;
            if (fieldValues && fieldValues[field.name] !== undefined) {
                input.value = fieldValues[field.name];
            }
            group.appendChild(input);
            container.appendChild(group);
        });
    }

    function renderSingleFields() {
        renderFieldsInto("single-fields-container", null);
    }

    function getFieldsFromContainer(containerId) {
        var content = {};
        var container = document.getElementById(containerId);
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

    window.switchTab = function (tab) {
        var tabs = document.querySelectorAll(".tab-item");
        var contents = document.querySelectorAll(".tab-content");
        tabs.forEach(function (t) { t.classList.remove("active"); });
        contents.forEach(function (c) { c.classList.remove("active"); });

        if (tab === "single") {
            tabs[0].classList.add("active");
            document.getElementById("tab-single").classList.add("active");
        } else {
            tabs[1].classList.add("active");
            document.getElementById("tab-batch").classList.add("active");
            if (batchPages.length === 0) {
                addBatchPage();
            }
        }
    };

    window.addBatchPage = function () {
        var pageData = {};
        templateFields.forEach(function (f) { pageData[f.name] = ""; });
        batchPages.push(pageData);
        currentBatchIndex = batchPages.length - 1;
        renderBatchTabs();
        renderBatchCurrentPage();
    };

    window.removeBatchPage = function (index, evt) {
        evt.stopPropagation();
        batchPages.splice(index, 1);
        if (batchPages.length === 0) {
            currentBatchIndex = 0;
            document.getElementById("batch-page-fields").style.display = "none";
            renderBatchTabs();
            return;
        }
        if (currentBatchIndex >= batchPages.length) {
            currentBatchIndex = batchPages.length - 1;
        }
        renderBatchTabs();
        renderBatchCurrentPage();
    };

    window.selectBatchPage = function (index) {
        saveCurrentBatchPage();
        currentBatchIndex = index;
        renderBatchTabs();
        renderBatchCurrentPage();
    };

    function saveCurrentBatchPage() {
        if (currentBatchIndex < batchPages.length) {
            batchPages[currentBatchIndex] = getFieldsFromContainer("batch-fields-container");
        }
    }

    function renderBatchTabs() {
        var container = document.getElementById("batch-page-tabs");
        container.innerHTML = "";
        batchPages.forEach(function (_, i) {
            var tab = document.createElement("div");
            tab.className = "batch-page-tab" + (i === currentBatchIndex ? " active" : "");
            tab.innerHTML = "第 " + (i + 1) + " 页" +
                '<button class="remove-page" onclick="removeBatchPage(' + i + ', event)">&times;</button>';
            tab.onclick = function () { selectBatchPage(i); };
            container.appendChild(tab);
        });
    }

    function renderBatchCurrentPage() {
        if (batchPages.length === 0) {
            document.getElementById("batch-page-fields").style.display = "none";
            return;
        }
        document.getElementById("batch-page-fields").style.display = "block";
        document.getElementById("batch-page-title").textContent = "第 " + (currentBatchIndex + 1) + " 页";
        renderFieldsInto("batch-fields-container", batchPages[currentBatchIndex]);
    }

    window.checkCoverage = function () {
        var text = document.getElementById("coverage-text").value.trim();
        if (!text) { alert("请先粘贴教案文本"); return; }

        fetch("/api/font/coverage", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: text })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("检查失败: " + result.error); return; }
                renderCoverageResult(result);
            });
    };

    function renderCoverageResult(result) {
        var section = document.getElementById("coverage-result");
        section.style.display = "block";

        var rate = result.coverage_rate || 0;

        var bar = document.getElementById("coverage-bar");
        bar.style.width = rate + "%";
        bar.className = "coverage-bar " + (rate >= 90 ? "high" : (rate >= 50 ? "mid" : "low"));

        document.getElementById("coverage-text-label").textContent = "覆盖率: " + rate.toFixed(1) + "%";

        var infoHtml = '<div class="result-item"><span class="result-label">不重复汉字数：</span><span class="result-value">' +
            (result.total_unique || 0) + '</span></div>';
        infoHtml += '<div class="result-item"><span class="result-label">已覆盖：</span><span class="result-value success">' +
            (result.collected || 0) + '</span></div>';
        infoHtml += '<div class="result-item"><span class="result-label">未覆盖：</span><span class="result-value warning">' +
            (result.missing || 0) + '</span></div>';
        document.getElementById("coverage-info").innerHTML = infoHtml;

        var missingSection = document.getElementById("missing-chars-section");
        if (result.missing_chars && result.missing_chars.length > 0) {
            missingSection.style.display = "block";
            document.getElementById("missing-chars-list").textContent = result.missing_chars.join(" ");
        } else {
            missingSection.style.display = "none";
        }
    }

    window.previewSingleGcode = function () {
        var templateName = document.getElementById("template-name").value;
        if (!templateName) { alert("请先选择模板"); return; }
        var content = getFieldsFromContainer("single-fields-container");

        fetch("/api/gcode/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ template_name: templateName, content: content })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("预览失败: " + result.error); return; }
                showSingleResult(result, false);
            });
    };

    window.generateSingleGcode = function () {
        var templateName = document.getElementById("template-name").value;
        if (!templateName) { alert("请先选择模板"); return; }
        var content = getFieldsFromContainer("single-fields-container");

        fetch("/api/gcode/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ template_name: templateName, content: content })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("生成失败: " + result.error); return; }
                showSingleResult(result, true);
            });
    };

    function showSingleResult(result, withDownload) {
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

        document.getElementById("result-info").innerHTML = infoHtml;

        if (result.gcode_preview) {
            document.getElementById("gcode-preview").innerHTML =
                '<div class="preview-box">' + escapeHtml(result.gcode_preview) + '</div>';
        }

        if (withDownload && result.filename) {
            document.getElementById("download-action").style.display = "flex";
            document.getElementById("download-link").href = "/api/gcode/download/" + result.filename;
        } else {
            document.getElementById("download-action").style.display = "none";
        }
    }

    window.batchGenerate = function () {
        saveCurrentBatchPage();
        if (batchPages.length === 0) { alert("请至少添加一个页面"); return; }

        var templateName = document.getElementById("template-name").value;
        if (!templateName) { alert("请先选择模板"); return; }

        var btn = document.getElementById("btn-batch-generate");
        btn.disabled = true;
        btn.textContent = "生成中...";

        var progressSection = document.getElementById("batch-progress");
        progressSection.style.display = "block";
        renderProgress(batchPages.length);

        fetch("/api/gcode/batch_generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ template_name: templateName, pages: batchPages })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                btn.disabled = false;
                btn.textContent = "批量生成";

                if (result.error) { alert("生成失败: " + result.error); return; }

                batchResult = result;
                renderProgressDone(result);

                if (result.filename) {
                    document.getElementById("btn-batch-download").style.display = "inline-block";
                }
            }).catch(function () {
                btn.disabled = false;
                btn.textContent = "批量生成";
                alert("请求失败，请检查网络");
            });
    };

    function renderProgress(total) {
        var list = document.getElementById("progress-list");
        list.innerHTML = "";
        for (var i = 0; i < total; i++) {
            var item = document.createElement("div");
            item.className = "progress-item";
            item.id = "progress-" + i;
            item.innerHTML = '<div class="progress-status pending"></div><span>第 ' + (i + 1) + ' 页 - 等待中</span>';
            list.appendChild(item);
        }
    }

    function renderProgressDone(result) {
        var perPageStats = result.per_page_stats || [];
        var list = document.getElementById("progress-list");
        list.innerHTML = "";

        perPageStats.forEach(function (stat, i) {
            var item = document.createElement("div");
            item.className = "progress-item";
            var statusClass = stat.error ? "error" : "done";
            var statusText = stat.error ? ("错误: " + stat.error) :
                ("总字数: " + (stat.total_chars || 0) + ", 可书写: " + (stat.written_chars || 0));
            item.innerHTML = '<div class="progress-status ' + statusClass + '"></div><span>第 ' + (i + 1) + ' 页 - ' + statusText + '</span>';
            list.appendChild(item);
        });

        if (perPageStats.length < batchPages.length) {
            for (var i = perPageStats.length; i < batchPages.length; i++) {
                var item = document.createElement("div");
                item.className = "progress-item";
                item.innerHTML = '<div class="progress-status pending"></div><span>第 ' + (i + 1) + ' 页 - 未处理</span>';
                list.appendChild(item);
            }
        }
    }

    window.downloadBatchGcode = function () {
        if (batchResult && batchResult.filename) {
            window.location.href = "/api/gcode/download/" + batchResult.filename;
        }
    };

    function loadGcodeFiles() {
        fetch("/api/gcode/list")
            .then(function (r) { return r.json(); })
            .then(function (data) {
                var select = document.getElementById("resume-file");
                select.innerHTML = '<option value="">请选择文件...</option>';
                (data.files || []).forEach(function (f) {
                    var opt = document.createElement("option");
                    opt.value = f.filename;
                    opt.textContent = f.filename + (f.size ? " (" + f.size + ")" : "");
                    select.appendChild(opt);
                });
            }).catch(function () {});
    }

    window.resumeGenerate = function () {
        var file = document.getElementById("resume-file").value;
        var page = parseInt(document.getElementById("resume-page").value, 10);
        if (!file) { alert("请选择G-code文件"); return; }
        if (isNaN(page) || page < 1) { alert("请输入有效的页码"); return; }

        fetch("/api/gcode/resume/" + encodeURIComponent(file), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ start_page: page })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("续写失败: " + result.error); return; }
                var section = document.getElementById("resume-result");
                section.style.display = "block";
                var html = '<div class="result-item"><span class="result-value success">续写G-code已生成</span></div>';
                html += '<div class="result-item"><span class="result-label">从第 ' + page + ' 页开始</span></div>';
                if (result.filename) {
                    html += '<div class="actions"><a class="btn btn-success" href="/api/gcode/download/' +
                        result.filename + '" download>下载续写G-code</a></div>';
                }
                section.innerHTML = html;
            });
    };

    function escapeHtml(str) {
        var div = document.createElement("div");
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    init();
})();

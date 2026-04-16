(function () {
    var PAGE_W = 200;
    var PAGE_H = 230;
    var SCALE = 3;
    var canvas = document.getElementById("editor-canvas");
    var ctx = canvas.getContext("2d");
    var wrapper = document.getElementById("canvas-wrapper");

    var currentTemplate = null;
    var selectedFieldIdx = -1;
    var fields = [];
    var templateName = "";

    var FIELD_COLORS = [
        "#4a90d9", "#d94a4a", "#4ad94a", "#d9d94a", "#d94ad9",
        "#4ad9d9", "#d98a4a", "#8a4ad9", "#4ad98a", "#d94a8a",
    ];

    function initCanvas() {
        canvas.width = PAGE_W * SCALE;
        canvas.height = PAGE_H * SCALE;
        wrapper.style.width = canvas.width + "px";
        wrapper.style.height = canvas.height + "px";
    }

    function mmToPx(mm) {
        return mm * SCALE;
    }

    function pxToMm(px) {
        return px / SCALE;
    }

    function drawGrid() {
        ctx.strokeStyle = "#e8e8e8";
        ctx.lineWidth = 0.5;
        for (var x = 0; x <= PAGE_W; x += 10) {
            ctx.beginPath();
            ctx.moveTo(mmToPx(x), 0);
            ctx.lineTo(mmToPx(x), mmToPx(PAGE_H));
            ctx.stroke();
        }
        for (var y = 0; y <= PAGE_H; y += 10) {
            ctx.beginPath();
            ctx.moveTo(0, mmToPx(y));
            ctx.lineTo(mmToPx(PAGE_W), mmToPx(y));
            ctx.stroke();
        }
    }

    function drawFields() {
        for (var i = 0; i < fields.length; i++) {
            var f = fields[i];
            var color = FIELD_COLORS[i % FIELD_COLORS.length];
            var px = mmToPx(f.x);
            var py = mmToPx(f.y);
            var pw = mmToPx(f.width);
            var ph = mmToPx(f.height);

            ctx.fillStyle = color + "18";
            ctx.fillRect(px, py, pw, ph);

            ctx.strokeStyle = selectedFieldIdx === i ? color : color + "88";
            ctx.lineWidth = selectedFieldIdx === i ? 2 : 1;
            ctx.setLineDash(selectedFieldIdx === i ? [] : [4, 2]);
            ctx.strokeRect(px, py, pw, ph);
            ctx.setLineDash([]);

            ctx.fillStyle = color;
            ctx.font = (SCALE * 3) + "px sans-serif";
            ctx.fillText(f.name, px + 2, py + SCALE * 3.5);

            if (selectedFieldIdx === i) {
                var handleSize = 5;
                var handles = getHandles(px, py, pw, ph);
                ctx.fillStyle = color;
                for (var h = 0; h < handles.length; h++) {
                    ctx.fillRect(handles[h].x - handleSize / 2, handles[h].y - handleSize / 2, handleSize, handleSize);
                }
            }
        }
    }

    function getHandles(px, py, pw, ph) {
        return [
            { x: px, y: py, cursor: "nw-resize", type: "tl" },
            { x: px + pw, y: py, cursor: "ne-resize", type: "tr" },
            { x: px, y: py + ph, cursor: "sw-resize", type: "bl" },
            { x: px + pw, y: py + ph, cursor: "se-resize", type: "br" },
        ];
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawGrid();
        drawFields();
    }

    function updateFieldList() {
        var container = document.getElementById("field-list");
        container.innerHTML = "";
        for (var i = 0; i < fields.length; i++) {
            var f = fields[i];
            var div = document.createElement("div");
            div.className = "field-item" + (selectedFieldIdx === i ? " active" : "");
            div.innerHTML = '<div class="field-name">' + escHtml(f.name) + '</div>' +
                '<div class="field-info">' + f.x + ',' + f.y + ' | ' + f.width + 'x' + f.height + 'mm | 字号' + f.font_size + 'mm</div>';
            div.dataset.index = i;
            div.addEventListener("click", function () {
                selectField(parseInt(this.dataset.index));
            });
            container.appendChild(div);
        }
    }

    function selectField(idx) {
        selectedFieldIdx = idx;
        render();
        updateFieldList();
        updateFieldEditor();
    }

    function updateFieldEditor() {
        var editor = document.getElementById("field-editor");
        if (selectedFieldIdx < 0 || selectedFieldIdx >= fields.length) {
            editor.style.display = "none";
            return;
        }
        editor.style.display = "block";
        var f = fields[selectedFieldIdx];
        document.getElementById("prop-name").value = f.name;
        document.getElementById("prop-x").value = f.x;
        document.getElementById("prop-y").value = f.y;
        document.getElementById("prop-width").value = f.width;
        document.getElementById("prop-height").value = f.height;
        document.getElementById("prop-font-size").value = f.font_size;
        document.getElementById("prop-line-height").value = f.line_height;
        document.getElementById("prop-alignment").value = f.alignment || "left";
    }

    function applyFieldProps() {
        if (selectedFieldIdx < 0 || selectedFieldIdx >= fields.length) return;
        var f = fields[selectedFieldIdx];
        f.name = document.getElementById("prop-name").value || f.name;
        f.x = parseFloat(document.getElementById("prop-x").value) || 0;
        f.y = parseFloat(document.getElementById("prop-y").value) || 0;
        f.width = parseFloat(document.getElementById("prop-width").value) || 10;
        f.height = parseFloat(document.getElementById("prop-height").value) || 10;
        f.font_size = parseFloat(document.getElementById("prop-font-size").value) || 4;
        f.line_height = parseFloat(document.getElementById("prop-line-height").value) || 6;
        f.alignment = document.getElementById("prop-alignment").value;
        render();
        updateFieldList();
    }

    var propInputs = ["prop-name", "prop-x", "prop-y", "prop-width", "prop-height", "prop-font-size", "prop-line-height", "prop-alignment"];
    propInputs.forEach(function (id) {
        document.getElementById(id).addEventListener("change", applyFieldProps);
        document.getElementById(id).addEventListener("input", applyFieldProps);
    });

    document.getElementById("btn-delete-field").addEventListener("click", function () {
        if (selectedFieldIdx >= 0 && selectedFieldIdx < fields.length) {
            fields.splice(selectedFieldIdx, 1);
            selectedFieldIdx = -1;
            render();
            updateFieldList();
            updateFieldEditor();
        }
    });

    document.getElementById("btn-add-field").addEventListener("click", function () {
        fields.push({
            name: "字段" + (fields.length + 1),
            x: 20,
            y: 20 + fields.length * 15,
            width: 60,
            height: 15,
            font_size: 4,
            line_height: 6,
            alignment: "left",
        });
        selectedFieldIdx = fields.length - 1;
        render();
        updateFieldList();
        updateFieldEditor();
    });

    var drag = null;

    canvas.addEventListener("mousedown", function (e) {
        var rect = canvas.getBoundingClientRect();
        var mx = e.clientX - rect.left;
        var my = e.clientY - rect.top;

        if (selectedFieldIdx >= 0 && selectedFieldIdx < fields.length) {
            var f = fields[selectedFieldIdx];
            var px = mmToPx(f.x);
            var py = mmToPx(f.y);
            var pw = mmToPx(f.width);
            var ph = mmToPx(f.height);
            var handles = getHandles(px, py, pw, ph);
            for (var h = 0; h < handles.length; h++) {
                if (Math.abs(mx - handles[h].x) < 6 && Math.abs(my - handles[h].y) < 6) {
                    drag = { type: "resize", handle: handles[h].type, field: f, startX: mx, startY: my, origX: f.x, origY: f.y, origW: f.width, origH: f.height };
                    return;
                }
            }
        }

        for (var i = fields.length - 1; i >= 0; i--) {
            var f2 = fields[i];
            var px2 = mmToPx(f2.x);
            var py2 = mmToPx(f2.y);
            var pw2 = mmToPx(f2.width);
            var ph2 = mmToPx(f2.height);
            if (mx >= px2 && mx <= px2 + pw2 && my >= py2 && my <= py2 + ph2) {
                selectField(i);
                drag = { type: "move", field: f2, startX: mx, startY: my, origX: f2.x, origY: f2.y };
                return;
            }
        }

        drag = { type: "draw", startX: mx, startY: my };
    });

    canvas.addEventListener("mousemove", function (e) {
        var rect = canvas.getBoundingClientRect();
        var mx = e.clientX - rect.left;
        var my = e.clientY - rect.top;

        document.getElementById("status-coords").textContent = "鼠标坐标: " + pxToMm(mx).toFixed(1) + ", " + pxToMm(my).toFixed(1) + " mm";

        if (!drag) {
            updateCursor(mx, my);
            return;
        }

        var dx = mx - drag.startX;
        var dy = my - drag.startY;

        if (drag.type === "move") {
            drag.field.x = Math.max(0, Math.min(PAGE_W - drag.field.width, drag.origX + pxToMm(dx)));
            drag.field.y = Math.max(0, Math.min(PAGE_H - drag.field.height, drag.origY + pxToMm(dy)));
            render();
            updateFieldList();
            updateFieldEditor();
        } else if (drag.type === "resize") {
            var dmmX = pxToMm(dx);
            var dmmY = pxToMm(dy);
            var f = drag.field;
            if (drag.handle === "br") {
                f.width = Math.max(5, drag.origW + dmmX);
                f.height = Math.max(5, drag.origH + dmmY);
            } else if (drag.handle === "bl") {
                f.x = Math.max(0, drag.origX + dmmX);
                f.width = Math.max(5, drag.origW - dmmX);
                f.height = Math.max(5, drag.origH + dmmY);
            } else if (drag.handle === "tr") {
                f.y = Math.max(0, drag.origY + dmmY);
                f.width = Math.max(5, drag.origW + dmmX);
                f.height = Math.max(5, drag.origH - dmmY);
            } else if (drag.handle === "tl") {
                f.x = Math.max(0, drag.origX + dmmX);
                f.y = Math.max(0, drag.origY + dmmY);
                f.width = Math.max(5, drag.origW - dmmX);
                f.height = Math.max(5, drag.origH - dmmY);
            }
            render();
            updateFieldList();
            updateFieldEditor();
        } else if (drag.type === "draw") {
            render();
            var x1 = Math.min(drag.startX, mx);
            var y1 = Math.min(drag.startY, my);
            var x2 = Math.max(drag.startX, mx);
            var y2 = Math.max(drag.startY, my);
            ctx.strokeStyle = "#4a90d9";
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
            ctx.setLineDash([]);
        }
    });

    canvas.addEventListener("mouseup", function (e) {
        if (drag && drag.type === "draw") {
            var rect = canvas.getBoundingClientRect();
            var mx = e.clientX - rect.left;
            var my = e.clientY - rect.top;
            var x1 = Math.min(drag.startX, mx);
            var y1 = Math.min(drag.startY, my);
            var x2 = Math.max(drag.startX, mx);
            var y2 = Math.max(drag.startY, my);
            if (x2 - x1 > SCALE * 3 && y2 - y1 > SCALE * 3) {
                var newField = {
                    name: "字段" + (fields.length + 1),
                    x: Math.round(pxToMm(x1) * 10) / 10,
                    y: Math.round(pxToMm(y1) * 10) / 10,
                    width: Math.round(pxToMm(x2 - x1) * 10) / 10,
                    height: Math.round(pxToMm(y2 - y1) * 10) / 10,
                    font_size: 4,
                    line_height: 6,
                    alignment: "left",
                };
                fields.push(newField);
                selectedFieldIdx = fields.length - 1;
                render();
                updateFieldList();
                updateFieldEditor();
            }
        }
        drag = null;
    });

    function updateCursor(mx, my) {
        if (selectedFieldIdx >= 0 && selectedFieldIdx < fields.length) {
            var f = fields[selectedFieldIdx];
            var handles = getHandles(mmToPx(f.x), mmToPx(f.y), mmToPx(f.width), mmToPx(f.height));
            for (var h = 0; h < handles.length; h++) {
                if (Math.abs(mx - handles[h].x) < 6 && Math.abs(my - handles[h].y) < 6) {
                    canvas.style.cursor = handles[h].cursor;
                    return;
                }
            }
        }
        for (var i = fields.length - 1; i >= 0; i--) {
            var f2 = fields[i];
            if (mx >= mmToPx(f2.x) && mx <= mmToPx(f2.x + f2.width) && my >= mmToPx(f2.y) && my <= mmToPx(f2.y + f2.height)) {
                canvas.style.cursor = "move";
                return;
            }
        }
        canvas.style.cursor = "crosshair";
    }

    function loadTemplateList() {
        fetch("/api/template/list").then(function (r) { return r.json(); }).then(function (data) {
            if (!data.ok) return;
            var list = document.getElementById("template-list");
            list.innerHTML = "";
            data.templates.forEach(function (t) {
                var li = document.createElement("li");
                li.textContent = t.name + " (" + t.field_count + "个字段)";
                li.dataset.name = t.name;
                if (t.name === templateName) li.className = "active";
                li.addEventListener("click", function () {
                    loadTemplate(t.name);
                });
                list.appendChild(li);
            });
        });
    }

    function loadTemplate(name) {
        fetch("/api/template/get/" + encodeURIComponent(name)).then(function (r) { return r.json(); }).then(function (data) {
            if (!data.ok) { alert("加载失败: " + data.error); return; }
            currentTemplate = data.template;
            templateName = data.template.name;
            fields = data.template.fields || [];
            selectedFieldIdx = -1;
            document.getElementById("template-name-display").textContent = "当前模板: " + templateName;
            render();
            updateFieldList();
            updateFieldEditor();
            loadTemplateList();
        });
    }

    function saveTemplate() {
        if (!templateName) {
            templateName = prompt("请输入模板名称:");
            if (!templateName) return;
        }
        var payload = {
            name: templateName,
            fields: fields,
        };
        var method = currentTemplate ? "PUT" : "POST";
        var url = currentTemplate ? "/api/template/update/" + encodeURIComponent(templateName) : "/api/template/create";
        fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        }).then(function (r) { return r.json(); }).then(function (data) {
            if (data.ok) {
                currentTemplate = data.template;
                templateName = data.template.name;
                document.getElementById("template-name-display").textContent = "已保存: " + templateName;
                loadTemplateList();
            } else {
                alert("保存失败: " + data.error);
            }
        });
    }

    document.getElementById("btn-new").addEventListener("click", function () {
        var name = prompt("请输入新模板名称:");
        if (!name) return;
        fetch("/api/template/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name, fields: [] }),
        }).then(function (r) { return r.json(); }).then(function (data) {
            if (data.ok) {
                loadTemplate(name);
            } else {
                alert("创建失败: " + data.error);
            }
        });
    });

    document.getElementById("btn-save").addEventListener("click", saveTemplate);

    document.getElementById("btn-delete").addEventListener("click", function () {
        if (!templateName) return;
        if (!confirm("确定删除模板 " + templateName + " ?")) return;
        fetch("/api/template/delete/" + encodeURIComponent(templateName), { method: "DELETE" }).then(function (r) { return r.json(); }).then(function (data) {
            if (data.ok) {
                currentTemplate = null;
                templateName = "";
                fields = [];
                selectedFieldIdx = -1;
                document.getElementById("template-name-display").textContent = "";
                render();
                updateFieldList();
                updateFieldEditor();
                loadTemplateList();
            } else {
                alert("删除失败: " + data.error);
            }
        });
    });

    document.getElementById("btn-render-test").addEventListener("click", function () {
        if (!templateName) { alert("请先选择一个模板"); return; }
        var content = {};
        fields.forEach(function (f) {
            content[f.name] = "测试文字内容";
        });
        fetch("/api/template/render", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ template_name: templateName, content: content }),
        }).then(function (r) { return r.json(); }).then(function (data) {
            if (data.ok) {
                renderTestResult(data.result);
            } else {
                alert("渲染失败: " + data.error);
            }
        });
    });

    function renderTestResult(result) {
        render();
        ctx.fillStyle = "rgba(74, 144, 217, 0.7)";
        ctx.font = (SCALE * 3.5) + "px sans-serif";
        result.chars.forEach(function (c) {
            ctx.fillText(c.char, mmToPx(c.x), mmToPx(c.y) + SCALE * 3.5);
        });
        if (result.truncated_fields && result.truncated_fields.length > 0) {
            alert("以下字段内容被截断: " + result.truncated_fields.join(", "));
        }
    }

    function escHtml(s) {
        var d = document.createElement("div");
        d.textContent = s;
        return d.innerHTML;
    }

    initCanvas();
    render();
    loadTemplateList();
})();

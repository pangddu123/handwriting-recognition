(function () {
    var configs = [];
    var activeName = "";
    var selectedName = "";
    var isNew = false;

    function init() {
        fetchActive();
        fetchList();
    }

    function fetchActive() {
        fetch("/api/hardware/active")
            .then(function (r) { return r.json(); })
            .then(function (data) { activeName = data.name || ""; renderList(); });
    }

    function fetchList() {
        fetch("/api/hardware/list")
            .then(function (r) { return r.json(); })
            .then(function (data) { configs = data.configs || []; renderList(); });
    }

    function renderList() {
        var container = document.getElementById("config-list");
        container.innerHTML = "";
        configs.forEach(function (cfg) {
            var card = document.createElement("div");
            card.className = "card";
            if (cfg.name === activeName) card.classList.add("active");
            if (cfg.filename === selectedName) card.classList.add("selected");
            card.innerHTML = '<div class="card-title">' + escapeHtml(cfg.name) + '</div>' +
                '<div class="card-desc">' + escapeHtml(cfg.filename) + '</div>';
            card.onclick = function () { selectConfig(cfg.filename); };
            container.appendChild(card);
        });
    }

    function selectConfig(filename) {
        isNew = false;
        selectedName = filename;
        renderList();
        fetch("/api/hardware/get/" + filename)
            .then(function (r) { return r.json(); })
            .then(function (data) { fillForm(data); });
    }

    function fillForm(data) {
        document.getElementById("panel-title").textContent = data.name || "新建配置";
        document.getElementById("config-form").style.display = "block";
        document.getElementById("cfg-name").value = data.name || "";
        document.getElementById("cfg-description").value = data.description || "";
        document.getElementById("cfg-work-area-width").value = data.work_area_width_mm || 200;
        document.getElementById("cfg-work-area-height").value = data.work_area_height_mm || 200;
        document.getElementById("cfg-writing-speed").value = data.writing_speed_mm_per_min || 1000;
        document.getElementById("cfg-travel-speed").value = data.travel_speed_mm_per_min || 3000;
        document.getElementById("cfg-z-pen-up").value = data.z_pen_up_mm || 5;
        document.getElementById("cfg-z-pen-down").value = data.z_pen_down_mm || 0;
        document.getElementById("cfg-z-pressure").value = data.z_pressure_range_mm || 0.5;
        document.getElementById("cfg-pen-type").value = data.pen_type || "ballpoint";
        document.getElementById("cfg-origin-x").value = data.origin_x_mm || 0;
        document.getElementById("cfg-origin-y").value = data.origin_y_mm || 0;
        document.getElementById("cal-z-up").value = data.z_pen_up_mm || 5;
        document.getElementById("cal-z-down").value = data.z_pen_down_mm || 0;
    }

    function getFormData() {
        return {
            name: document.getElementById("cfg-name").value,
            description: document.getElementById("cfg-description").value,
            work_area_width_mm: parseFloat(document.getElementById("cfg-work-area-width").value),
            work_area_height_mm: parseFloat(document.getElementById("cfg-work-area-height").value),
            writing_speed_mm_per_min: parseFloat(document.getElementById("cfg-writing-speed").value),
            travel_speed_mm_per_min: parseFloat(document.getElementById("cfg-travel-speed").value),
            z_pen_up_mm: parseFloat(document.getElementById("cal-z-up").value),
            z_pen_down_mm: parseFloat(document.getElementById("cal-z-down").value),
            z_pressure_range_mm: parseFloat(document.getElementById("cfg-z-pressure").value),
            pen_type: document.getElementById("cfg-pen-type").value,
            origin_x_mm: parseFloat(document.getElementById("cfg-origin-x").value),
            origin_y_mm: parseFloat(document.getElementById("cfg-origin-y").value)
        };
    }

    window.saveConfig = function () {
        var data = getFormData();
        var url, method;
        if (isNew) {
            url = "/api/hardware/create";
            method = "POST";
        } else {
            url = "/api/hardware/update/" + selectedName;
            method = "PUT";
        }
        fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("保存失败: " + result.error); return; }
                isNew = false;
                fetchList();
                fetchActive();
                alert("保存成功");
            });
    };

    window.activateCurrent = function () {
        if (!selectedName && !isNew) { alert("请先选择配置"); return; }
        var name = isNew ? document.getElementById("cfg-name").value : selectedName;
        fetch("/api/hardware/activate/" + name, { method: "POST" })
            .then(function (r) { return r.json(); })
            .then(function () { fetchActive(); alert("已激活"); });
    };

    window.deleteCurrent = function () {
        if (!selectedName) { alert("请先选择配置"); return; }
        if (!confirm("确定要删除此配置吗？")) return;
        fetch("/api/hardware/delete/" + selectedName, { method: "DELETE" })
            .then(function (r) { return r.json(); })
            .then(function () {
                selectedName = "";
                document.getElementById("config-form").style.display = "none";
                document.getElementById("panel-title").textContent = "请选择或新建一个配置";
                fetchList();
                fetchActive();
            });
    };

    window.createNewConfig = function () {
        isNew = true;
        selectedName = "";
        renderList();
        fillForm({
            name: "",
            description: "",
            work_area_width_mm: 200,
            work_area_height_mm: 200,
            writing_speed_mm_per_min: 1000,
            travel_speed_mm_per_min: 3000,
            z_pen_up_mm: 5,
            z_pen_down_mm: 0,
            z_pressure_range_mm: 0.5,
            pen_type: "ballpoint",
            origin_x_mm: 0,
            origin_y_mm: 0
        });
        document.getElementById("panel-title").textContent = "新建配置";
    };

    window.adjustCal = function (id, delta) {
        var el = document.getElementById(id);
        el.value = (parseFloat(el.value) + delta).toFixed(1);
    };

    var zcalibrations = [];

    function loadZCalibrations() {
        fetch("/api/hardware/z_calibration/list")
            .then(function (r) { return r.json(); })
            .then(function (data) {
                zcalibrations = data.calibrations || [];
                renderZCalList();
            }).catch(function () {
                zcalibrations = [];
                renderZCalList();
            });
    }

    function renderZCalList() {
        var container = document.getElementById("zcal-list");
        if (!container) return;
        container.innerHTML = "";
        if (zcalibrations.length === 0) {
            container.innerHTML = '<div style="font-size:13px; color:#999; padding:8px 0;">暂无保存的校准方案</div>';
            return;
        }
        zcalibrations.forEach(function (cal, i) {
            var item = document.createElement("div");
            item.style.cssText = "display:flex; align-items:center; justify-content:space-between; padding:10px 0; border-bottom:1px solid #f0f0f0;";
            var info = document.createElement("div");
            info.innerHTML = '<div style="font-weight:600; font-size:14px;">' + escapeHtml(cal.name) + '</div>';
            item.appendChild(info);
            var btns = document.createElement("div");
            btns.style.cssText = "display:flex; gap:8px;";
            var loadBtn = document.createElement("button");
            loadBtn.className = "btn btn-default";
            loadBtn.style.cssText = "padding:4px 12px; font-size:12px;";
            loadBtn.textContent = "加载";
            loadBtn.onclick = function () { loadZCalibration(cal.filename || cal.name); };
            var delBtn = document.createElement("button");
            delBtn.className = "btn btn-danger";
            delBtn.style.cssText = "padding:4px 12px; font-size:12px;";
            delBtn.textContent = "删除";
            delBtn.onclick = function () { deleteZCalibration(cal.filename || cal.name); };
            btns.appendChild(loadBtn);
            btns.appendChild(delBtn);
            item.appendChild(btns);
            container.appendChild(item);
        });
    }

    window.saveZCalibration = function () {
        var name = document.getElementById("zcal-name").value.trim();
        if (!name) { alert("请输入校准名称"); return; }
        var corners = {
            top_left: parseFloat(document.getElementById("zcal-tl").value) || 0,
            top_right: parseFloat(document.getElementById("zcal-tr").value) || 0,
            bottom_left: parseFloat(document.getElementById("zcal-bl").value) || 0,
            bottom_right: parseFloat(document.getElementById("zcal-br").value) || 0
        };
        fetch("/api/hardware/z_calibration/save", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name, corners: corners })
        }).then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("保存失败: " + result.error); return; }
                alert("校准方案已保存");
                loadZCalibrations();
            });
    };

    function loadZCalibration(filename) {
        fetch("/api/hardware/z_calibration/" + encodeURIComponent(filename))
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data.error) { alert("加载失败: " + data.error); return; }
                var corners = data.corners || {};
                document.getElementById("zcal-name").value = data.name || "";
                document.getElementById("zcal-tl").value = corners.top_left || 0;
                document.getElementById("zcal-tr").value = corners.top_right || 0;
                document.getElementById("zcal-bl").value = corners.bottom_left || 0;
                document.getElementById("zcal-br").value = corners.bottom_right || 0;
            });
    }

    function deleteZCalibration(name) {
        if (!confirm("确定要删除校准方案 \"" + name + "\" 吗？")) return;
        fetch("/api/hardware/z_calibration/delete/" + encodeURIComponent(name), { method: "DELETE" })
            .then(function (r) { return r.json(); })
            .then(function () { loadZCalibrations(); });
    }

    window.generateMeasureGcode = function () {
        fetch("/api/hardware/z_calibration/measure_gcode", { method: "POST" })
            .then(function (r) { return r.json(); })
            .then(function (result) {
                if (result.error) { alert("生成失败: " + result.error); return; }
                if (result.filename) {
                    window.location.href = "/api/gcode/download/" + result.filename;
                } else {
                    alert("四角测量G-code已生成");
                }
            });
    };

    function escapeHtml(str) {
        var div = document.createElement("div");
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    init();
    loadZCalibrations();
})();

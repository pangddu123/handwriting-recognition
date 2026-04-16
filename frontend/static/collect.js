(function () {
    var canvas = document.getElementById("drawCanvas");
    var ctx = canvas.getContext("2d");
    var currentChar = document.getElementById("currentChar");
    var progressFill = document.getElementById("progressFill");
    var progressText = document.getElementById("progressText");
    var btnConfirm = document.getElementById("btnConfirm");
    var btnRewrite = document.getElementById("btnRewrite");
    var btnSkip = document.getElementById("btnSkip");
    var btnBack = document.getElementById("btnBack");
    var completeMessage = document.getElementById("completeMessage");

    var strokes = [];
    var currentStroke = [];
    var isDrawing = false;
    var startTime = null;
    var charHistory = [];

    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#000";

    function clearCanvas() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function getCanvasPoint(e) {
        var rect = canvas.getBoundingClientRect();
        var clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        return {
            x: (clientX - rect.left) / canvas.width,
            y: (clientY - rect.top) / canvas.height,
        };
    }

    function startStroke(e) {
        e.preventDefault();
        isDrawing = true;
        if (!startTime) {
            startTime = Date.now();
        }
        var point = getCanvasPoint(e);
        point.t = Date.now() - startTime;
        currentStroke = [point];
        ctx.beginPath();
        ctx.moveTo(point.x * canvas.width, point.y * canvas.height);
    }

    function moveStroke(e) {
        e.preventDefault();
        if (!isDrawing) return;
        var point = getCanvasPoint(e);
        point.t = Date.now() - startTime;
        currentStroke.push(point);
        ctx.lineTo(point.x * canvas.width, point.y * canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(point.x * canvas.width, point.y * canvas.height);
    }

    function endStroke(e) {
        e.preventDefault();
        if (!isDrawing) return;
        isDrawing = false;
        if (currentStroke.length > 0) {
            strokes.push({ points: currentStroke });
            currentStroke = [];
        }
    }

    canvas.addEventListener("mousedown", startStroke);
    canvas.addEventListener("mousemove", moveStroke);
    canvas.addEventListener("mouseup", endStroke);
    canvas.addEventListener("mouseleave", endStroke);
    canvas.addEventListener("touchstart", startStroke);
    canvas.addEventListener("touchmove", moveStroke);
    canvas.addEventListener("touchend", endStroke);

    function fetchProgress() {
        fetch("/api/font/progress")
            .then(function (res) { return res.json(); })
            .then(function (data) {
                var pct = data.total > 0 ? (data.collected / data.total * 100) : 0;
                progressFill.style.width = pct + "%";
                progressText.textContent = data.collected + " / " + data.total;
            });
    }

    function fetchNextChar() {
        fetch("/api/font/next")
            .then(function (res) { return res.json(); })
            .then(function (data) {
                if (data.char) {
                    currentChar.textContent = data.char;
                    completeMessage.style.display = "none";
                    resetCanvas();
                    btnBack.disabled = charHistory.length === 0;
                } else {
                    currentChar.textContent = "";
                    completeMessage.style.display = "block";
                    btnConfirm.disabled = true;
                    btnSkip.disabled = true;
                    btnRewrite.disabled = true;
                    btnBack.disabled = true;
                }
                fetchProgress();
            });
    }

    function resetCanvas() {
        strokes = [];
        currentStroke = [];
        isDrawing = false;
        startTime = null;
        clearCanvas();
        btnConfirm.disabled = false;
        btnSkip.disabled = false;
        btnRewrite.disabled = false;
    }

    function saveStrokeData() {
        var char = currentChar.textContent;
        if (!char || strokes.length === 0) return;
        fetch("/api/font/save", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ char: char, strokes: strokes }),
        })
            .then(function (res) { return res.json(); })
            .then(function () {
                charHistory.push(char);
                fetchNextChar();
            });
    }

    btnConfirm.addEventListener("click", saveStrokeData);

    btnRewrite.addEventListener("click", function () {
        resetCanvas();
    });

    btnSkip.addEventListener("click", function () {
        fetchNextChar();
    });

    btnBack.addEventListener("click", function () {
        if (charHistory.length === 0) return;
        var prevChar = charHistory.pop();
        currentChar.textContent = prevChar;
        resetCanvas();
        btnBack.disabled = charHistory.length === 0;
    });

    fetchNextChar();
})();

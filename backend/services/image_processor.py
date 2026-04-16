import cv2
import numpy as np

from backend.config import IMAGE_PROCESS_CONFIG


def preprocess_image(image_array):
    if len(image_array.shape) == 3:
        gray = cv2.cvtColor(image_array, cv2.COLOR_BGR2GRAY)
    else:
        gray = image_array.copy()

    gray = cv2.GaussianBlur(gray, (3, 3), 0)

    config = IMAGE_PROCESS_CONFIG
    binary = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY_INV,
        config["binary_block_size"],
        config["binary_c_constant"]
    )

    target = config["target_size"]
    resized = cv2.resize(binary, (target, target), interpolation=cv2.INTER_AREA)

    kernel = np.ones((2, 2), np.uint8)
    cleaned = cv2.morphologyEx(resized, cv2.MORPH_CLOSE, kernel)

    return cleaned


def normalize_to_grid_coords(points, image_size):
    if not points:
        return points
    return [
        {"x": p[0] / image_size, "y": p[1] / image_size}
        for p in points
    ]


def zhang_suen_thin(image):
    skeleton = image.copy() // 255
    changed = True
    while changed:
        changed = False
        for step in [0, 1]:
            rows, cols = skeleton.shape
            to_remove = []
            for i in range(1, rows - 1):
                for j in range(1, cols - 1):
                    if skeleton[i, j] != 1:
                        continue
                    p2 = skeleton[i - 1, j]
                    p3 = skeleton[i - 1, j + 1]
                    p4 = skeleton[i, j + 1]
                    p5 = skeleton[i + 1, j + 1]
                    p6 = skeleton[i + 1, j]
                    p7 = skeleton[i + 1, j - 1]
                    p8 = skeleton[i, j - 1]
                    p9 = skeleton[i - 1, j - 1]

                    neighbors = [p2, p3, p4, p5, p6, p7, p8, p9]
                    transitions = 0
                    for k in range(8):
                        if neighbors[k] == 0 and neighbors[(k + 1) % 8] == 1:
                            transitions += 1

                    count = sum(neighbors)

                    if step == 0:
                        condition = (p2 * p4 * p6 == 0) and (p4 * p6 * p8 == 0)
                    else:
                        condition = (p2 * p4 * p8 == 0) and (p2 * p6 * p8 == 0)

                    if transitions == 1 and 2 <= count <= 6 and condition:
                        to_remove.append((i, j))

            for i, j in to_remove:
                skeleton[i, j] = 0
                changed = True

    return (skeleton * 255).astype(np.uint8)


def trace_skeleton_paths(skeleton):
    rows, cols = skeleton.shape
    visited = np.zeros_like(skeleton, dtype=bool)
    paths = []

    def get_neighbors(r, c):
        nbrs = []
        for dr in [-1, 0, 1]:
            for dc in [-1, 0, 1]:
                if dr == 0 and dc == 0:
                    continue
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and skeleton[nr, nc] > 0 and not visited[nr, nc]:
                    nbrs.append((nr, nc))
        return nbrs

    def count_skeleton_neighbors(r, c):
        count = 0
        for dr in [-1, 0, 1]:
            for dc in [-1, 0, 1]:
                if dr == 0 and dc == 0:
                    continue
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and skeleton[nr, nc] > 0:
                    count += 1
        return count

    endpoints = []
    for i in range(rows):
        for j in range(cols):
            if skeleton[i, j] > 0 and count_skeleton_neighbors(i, j) == 1:
                endpoints.append((i, j))

    if not endpoints:
        for i in range(rows):
            for j in range(cols):
                if skeleton[i, j] > 0:
                    endpoints.append((i, j))
                    break
            if endpoints:
                break

    for start_r, start_c in endpoints:
        if visited[start_r, start_c]:
            continue

        path = [(start_c, start_r)]
        visited[start_r, start_c] = True

        current = (start_r, start_c)
        while True:
            nbrs = get_neighbors(current[0], current[1])
            if not nbrs:
                break

            best = None
            for nr, nc in nbrs:
                if not visited[nr, nc]:
                    best = (nr, nc)
                    break

            if best is None:
                break

            visited[best[0], best[1]] = True
            path.append((best[1], best[0]))
            current = best

        if len(path) >= 3:
            paths.append(path)

    visited_count = np.sum(visited)
    total_count = np.sum(skeleton > 0)

    if visited_count < total_count:
        for i in range(rows):
            for j in range(cols):
                if skeleton[i, j] > 0 and not visited[i, j]:
                    path = [(j, i)]
                    visited[i, j] = True
                    current = (i, j)
                    while True:
                        nbrs = get_neighbors(current[0], current[1])
                        if not nbrs:
                            break
                        best = None
                        for nr, nc in nbrs:
                            if not visited[nr, nc]:
                                best = (nr, nc)
                                break
                        if best is None:
                            break
                        visited[best[0], best[1]] = True
                        path.append((best[1], best[0]))
                        current = best
                    if len(path) >= 3:
                        paths.append(path)

    return paths


def extract_strokes_from_image(binary_image):
    from backend.config import IMAGE_PROCESS_CONFIG

    skeleton = zhang_suen_thin(binary_image)
    raw_paths = trace_skeleton_paths(skeleton)

    image_size = binary_image.shape[0]

    strokes = []
    for path in raw_paths:
        normalized = normalize_to_grid_coords(path, image_size)
        strokes.append({"points": normalized})

    return strokes

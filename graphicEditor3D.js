const canvas3D = document.getElementById('drawingCanvas3D');
const ctx3D = canvas3D.getContext('2d');
const statusBar3D = document.getElementById('statusBar3D');

// Центр координат и масштаб
let centerX3D, centerY3D;
const GRID_SIZE_3D = 20;

// Система координат и камера
let camera3D = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    projection: 'isometric'
};

// Структуры данных
let lines3D = [];
let points3D = [];
let groups3D = [];
let currentGroup3D = null;

// Состояние редактора
let currentMode3D = 'create';
let isDrawing3D = false;
let currentLine3D = null;
let selectedLine3D = null;
let selectedGroup3D = null;
let dragPoint3D = null;

// Текущая координата Z для создания линий
let currentZ = 0;

// Флаги для управления мышью
let isRightMouseDown = false;
let lastMouseX = 0;
let lastMouseY = 0;

// Переменные для точек схода
let vanishingPoints = [];
let vanishingLines = [];

// Параметры триметрической проекции
let trimetricParams = {
    phi: 30 * Math.PI / 180,
    theta: 60 * Math.PI / 180,
    zc: 5,
    isProjected: false
};

// Хранилище исходных координат групп
let originalGroupCoordinates = new Map();

// Инициализация 3D редактора
function init3D() {
    resizeCanvas3D();
    window.addEventListener('resize', resizeCanvas3D);
    
    // Обработчики событий мыши
    canvas3D.addEventListener('mousedown', handleMouseDown3D);
    canvas3D.addEventListener('mousemove', handleMouseMove3D);
    canvas3D.addEventListener('mouseup', handleMouseUp3D);
    canvas3D.addEventListener('mouseleave', handleMouseUp3D);
    canvas3D.addEventListener('wheel', handleMouseWheel3D);
    canvas3D.addEventListener('contextmenu', (e) => e.preventDefault());
    
    // Обработчики кнопок режимов
    document.getElementById('createMode3D').addEventListener('click', () => setMode3D('create'));
    document.getElementById('createPointMode3D').addEventListener('click', () => showCreatePointDialog());
    document.getElementById('createLineManualMode3D').addEventListener('click', () => showCreateLineManualDialog());
    document.getElementById('createCubeMode3D').addEventListener('click', () => showCreateCubeDialog());
    document.getElementById('editMode3D').addEventListener('click', () => setMode3D('edit'));
    document.getElementById('deleteMode3D').addEventListener('click', () => setMode3D('delete'));
    document.getElementById('groupMode3D').addEventListener('click', () => setMode3D('group'));
    
    // Обработчики преобразований
    document.getElementById('translateBtn3D').addEventListener('click', showTranslateDialog3D);
    document.getElementById('scaleBtn3D').addEventListener('click', showScaleDialog3D);
    document.getElementById('rotateBtn3D').addEventListener('click', showRotateDialog3D);
    document.getElementById('mirrorBtn3D').addEventListener('click', showMirrorDialog3D);
    document.getElementById('projectBtn3D').addEventListener('click', showProjectDialog3D);
    
    // Управление камерой
    document.getElementById('resetCamera3D').addEventListener('click', resetCamera3D);
    document.getElementById('togglePerspective3D').addEventListener('click', toggleProjection3D);
    
    // Группировка
    document.getElementById('ungroupBtn3D').addEventListener('click', ungroupSelected3D);
    document.getElementById('clearGroupsBtn3D').addEventListener('click', clearAllGroups3D);
    
    // Диалоги
    document.querySelectorAll('.apply-transform-3d').forEach(btn => {
        btn.addEventListener('click', applyTransformFromDialog3D);
    });
    
    // Закрытие диалогов
    document.querySelectorAll('.dialog .cancel').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.target.closest('.dialog').style.display = 'none';
        });
    });

    // Обработчики для изменения координаты Z
    document.getElementById('decreaseZ3D').addEventListener('click', () => changeZ3D(-0.5));
    document.getElementById('increaseZ3D').addEventListener('click', () => changeZ3D(0.5));
    document.addEventListener('keydown', handleKeyDown3D);
    
    // Добавляем управление файлами
    setupFileControls3D();
    
    redrawCanvas3D();
    updateStatusBar3D('3D редактор готов. Используйте Q/W для изменения Z. Текущая Z: 0');
}

// Сохраняем исходные координаты группы перед проецированием
function saveOriginalGroupCoordinates(group) {
    const original = [];
    group.lines.forEach(line => {
        original.push({
            id: line.id,
            x1: line.x1, y1: line.y1, z1: line.z1,
            x2: line.x2, y2: line.y2, z2: line.z2
        });
    });
    originalGroupCoordinates.set(group.id, original);
}

// Восстанавливаем исходные координаты группы
function restoreOriginalGroupCoordinates(group) {
    const original = originalGroupCoordinates.get(group.id);
    if (original) {
        original.forEach(coord => {
            const line = group.lines.find(l => l.id === coord.id);
            if (line) {
                line.x1 = coord.x1;
                line.y1 = coord.y1;
                line.z1 = coord.z1;
                line.x2 = coord.x2;
                line.y2 = coord.y2;
                line.z2 = coord.z2;
            }
        });
    }
}

// Обработка колесика мыши для масштабирования
function handleMouseWheel3D(e) {
    if (isRightMouseDown) {
        e.preventDefault();
        const zoomIntensity = 0.1;
        const delta = e.deltaY > 0 ? -zoomIntensity : zoomIntensity;
        
        camera3D.scale *= (1 + delta);
        camera3D.scale = Math.max(0.1, Math.min(5, camera3D.scale));
        
        redrawCanvas3D();
        updateStatusBar3D(`Масштаб: ${(camera3D.scale * 100).toFixed(0)}%`);
    }
}

// Изменение координаты Z
function changeZ3D(delta) {
    currentZ += delta;
    document.getElementById('currentZValue3D').textContent = currentZ.toFixed(1);
    updateStatusBar3D(`Координата Z изменена: ${currentZ.toFixed(1)}`);
    redrawCanvas3D();
}

// Обработка клавиш для изменения координаты Z
function handleKeyDown3D(e) {
    if (e.key === 'q' || e.key === 'Q' || e.key === 'й' || e.key === 'Й') {
        changeZ3D(-0.5);
        e.preventDefault();
    } else if (e.key === 'w' || e.key === 'W' || e.key === 'ц' || e.key === 'Ц') {
        changeZ3D(0.5);
        e.preventDefault();
    }
}

// Изменение размера canvas
function resizeCanvas3D() {
    const container = canvas3D.parentElement;
    canvas3D.width = container.clientWidth - 30;
    canvas3D.height = 500;
    
    centerX3D = canvas3D.width / 2;
    centerY3D = canvas3D.height / 2;
    
    redrawCanvas3D();
}

// Преобразование экранных координат в системные 3D
function screenToSystem3D(screenX, screenY) {
    return {
        x: (screenX - centerX3D - camera3D.offsetX) / (GRID_SIZE_3D * camera3D.scale),
        y: (centerY3D - screenY - camera3D.offsetY) / (GRID_SIZE_3D * camera3D.scale),
        z: currentZ
    };
}

// Создание правильной триметрической матрицы проекции
function createTrimetricProjectionMatrix(phi, theta, zc) {
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const cosTheta = Math.cos(theta);
    const sinTheta = Math.sin(theta);
    
    // Матрица проекции 4x4 согласно вашей картинке
    return [
        [cosPhi, sinPhi * sinTheta, 0, sinPhi * cosTheta / zc],
        [0, cosTheta, 0, -sinTheta / zc],
        [sinPhi, -sinTheta * cosPhi, 0, -cosTheta * cosPhi / zc],
        [0, 0, 0, 1]
    ];
}

// Умножение вектора на матрицу (правильный порядок)
function multiplyMatrixPoint(pointVector, projectionMatrix) {
    // pointVector = [x, y, z, 1] - вектор-строка
    // projectionMatrix - матрица 4x4
    
    const result = [0, 0, 0, 0];
    
    // Умножение вектора-строки на матрицу: result = pointVector × projectionMatrix
    for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
            result[j] += pointVector[i] * projectionMatrix[i][j];
        }
    }
    
    return result;
}

// Применение триметрической проекции к группе точек через матричное умножение
function applyTrimetricProjectionToGroupMatrix(group, phi, theta, zc) {
    const projectionMatrix = createTrimetricProjectionMatrix(phi, theta, zc);
    
    console.log("=== МАТРИЧНОЕ ПРОЕЦИРОВАНИЕ ===");
    
    // Создаем матрицу точек (каждая строка - точка [x, y, z, 1])
    const pointMatrix = [];
    const pointInfo = []; // Сохраняем информацию о точках
    
    group.lines.forEach(line => {
        pointMatrix.push([line.x1, line.y1, line.z1, 1]);
        pointInfo.push({ line: line, isStart: true });
        
        pointMatrix.push([line.x2, line.y2, line.z2, 1]);
        pointInfo.push({ line: line, isStart: false });
    });
    
    console.log("Матрица точек:");
    pointMatrix.forEach(row => console.log(row.map(val => val.toFixed(3))));
    
    // Умножаем каждую точку на матрицу проекции
    const projectedMatrix = pointMatrix.map(pointVector => 
        multiplyMatrixPoint(pointVector, projectionMatrix)
    );
    
    console.log("После умножения:");
    projectedMatrix.forEach(row => console.log(row.map(val => val.toFixed(4))));
    
    // Нормализация
    const normalizedMatrix = projectedMatrix.map(row => {
        const w = row[3];
        if (w !== 0) {
            return [
                row[0] / w,
                row[1] / w,
                row[2] / w,
                1
            ];
        }
        return [row[0], row[1], row[2], 1];
    });
    
    console.log("После нормализации:");
    normalizedMatrix.forEach(row => console.log(row.map(val => val.toFixed(4))));
    
    // Обновляем координаты линий
    normalizedMatrix.forEach((normalizedPoint, index) => {
        const info = pointInfo[index];
        const line = info.line;
        
        const roundedX = Math.round(normalizedPoint[0] * 1000) / 1000;
        const roundedY = Math.round(normalizedPoint[1] * 1000) / 1000;
        const roundedZ = Math.round(normalizedPoint[2] * 1000) / 1000;
        
        if (info.isStart) {
            line.x1 = roundedX;
            line.y1 = roundedY;
            line.z1 = roundedZ;
        } else {
            line.x2 = roundedX;
            line.y2 = roundedY;
            line.z2 = roundedZ;
        }
    });
    
    return group;
}

// Функция для отладки - показывает все вычисления
function debugProjection(group, phi, theta) {
    const phiRad = phi * Math.PI / 180;
    const thetaRad = theta * Math.PI / 180;
    const zc = trimetricParams.zc;
    
    console.log("=== ДЕБАГ ПРОЕЦИРОВАНИЯ ===");
    
    // Показываем матрицу проекции
    const matrix = createTrimetricProjectionMatrix(phiRad, thetaRad, zc);
    console.log("Матрица проекции:");
    matrix.forEach(row => console.log(row.map(val => val.toFixed(4))));
    
    // Показываем точки схода
    const tanPhi = Math.tan(phiRad);
    const tanTheta = Math.tan(thetaRad);
    const cosTheta = Math.cos(thetaRad);
    
    console.log("Вычисления точек схода:");
    console.log(`tgφ = ${tanPhi.toFixed(4)}, tgθ = ${tanTheta.toFixed(4)}, cosθ = ${cosTheta.toFixed(4)}`);
}

// Создание линий-продолжений к точкам схода
function createVanishingLines(line) {
    const dx = line.x2 - line.x1;
    const dy = line.y2 - line.y1;
    
    // Определяем тип линии по её ориентации
    const isHorizontal = Math.abs(dx) > Math.abs(dy);
    const isVertical = Math.abs(dy) > Math.abs(dx);
    
    if (isHorizontal) {
        if (dx > 0) {
            vanishingLines.push({
                x1: line.x2, y1: line.y2, z1: line.z2,
                x2: vanishingPoints[0].x, y2: vanishingPoints[0].y, z2: vanishingPoints[0].z,
                type: 'Vx'
            });
        } else {
            vanishingLines.push({
                x1: line.x1, y1: line.y1, z1: line.z1,
                x2: vanishingPoints[2].x, y2: vanishingPoints[2].y, z2: vanishingPoints[2].z,
                type: 'Vz'
            });
        }
    } else if (isVertical) {
        vanishingLines.push({
            x1: line.x2, y1: line.y2, z1: line.z2,
            x2: vanishingPoints[1].x, y2: vanishingPoints[1].y, z2: vanishingPoints[1].z,
            type: 'Vy'
        });
    }
}

// Основная функция проецирования
function applyProjection3D(group, phi = 30, theta = 60, zc = 10) {
    // Сохраняем исходные координаты перед проецированием
    if (!originalGroupCoordinates.has(group.id)) {
        saveOriginalGroupCoordinates(group);
    }
    
    const phiRad = phi * Math.PI / 180;
    const thetaRad = theta * Math.PI / 180;
    
    // Обновляем параметры триметрической проекции
    trimetricParams.phi = phiRad;
    trimetricParams.theta = thetaRad;
    trimetricParams.zc = zc;
    trimetricParams.isProjected = true;
    
    console.log("=== ТРИМЕТРИЧЕСКАЯ ПРОЕКЦИЯ ===");
    console.log(`φ = ${phi}° = ${phiRad} рад`);
    console.log(`θ = ${theta}° = ${thetaRad} рад`);
    console.log(`Zc = ${zc}`);
    
    // Используем матричный метод
    applyTrimetricProjectionToGroupMatrix(group, phiRad, thetaRad, zc);
    
    // Вычисляем точки схода для визуализации
    calculateVanishingPoints(phiRad, thetaRad, zc);
    
    // Создаем линии-продолжения
    createAllVanishingLines(group);
}
function calculateVanishingPoints(phi, theta, zc) {
    const tanPhi = Math.tan(phi);
    const tanTheta = Math.tan(theta);
    const cosTheta = Math.cos(theta);
    
    vanishingPoints = [
        { 
            x: (zc / (tanPhi * cosTheta)), 
            y: (zc * tanTheta),
            z: 0,
            name: 'Vx'
        },
        { 
            x: 0, 
            y: (-zc / tanTheta),
            z: 0,
            name: 'Vy'
        },
        { 
            x: (-zc * tanPhi / cosTheta), 
            y: (zc * tanTheta),
            z: 0,
            name: 'Vz'
        }
    ];
    
    console.log("Точки схода:");
    vanishingPoints.forEach(point => {
        console.log(`${point.name}: (${point.x.toFixed(3)}, ${point.y.toFixed(3)})`);
    });
}
function createAllVanishingLines(group) {
    vanishingLines = [];
    
    group.lines.forEach(line => {
        createVanishingLines(line);
    });
}

// Преобразование 3D координат в экранные
function systemToScreen3D(x, y, z) {
    let screenX, screenY;
    
    if (trimetricParams.isProjected && camera3D.projection === 'isometric') {
        // Для триметрической проекции используем уже проецированные координаты
        screenX = x * GRID_SIZE_3D * camera3D.scale + centerX3D + camera3D.offsetX;
        screenY = centerY3D - y * GRID_SIZE_3D * camera3D.scale + camera3D.offsetY;
    } else {
        switch (camera3D.projection) {
            case 'isometric':
                screenX = (x - z * 0.5) * GRID_SIZE_3D * camera3D.scale + centerX3D + camera3D.offsetX;
                screenY = centerY3D - (y - z * 0.5) * GRID_SIZE_3D * camera3D.scale + camera3D.offsetY;
                break;
            case 'xy':
                screenX = x * GRID_SIZE_3D * camera3D.scale + centerX3D + camera3D.offsetX;
                screenY = centerY3D - y * GRID_SIZE_3D * camera3D.scale + camera3D.offsetY;
                break;
            case 'xz':
                screenX = x * GRID_SIZE_3D * camera3D.scale + centerX3D + camera3D.offsetX;
                screenY = centerY3D - (z + y * 0.3) * GRID_SIZE_3D * camera3D.scale + camera3D.offsetY;
                break;
            case 'yz':
                screenX = (z + x * 0.3) * GRID_SIZE_3D * camera3D.scale + centerX3D + camera3D.offsetX;
                screenY = centerY3D - y * GRID_SIZE_3D * camera3D.scale + camera3D.offsetY;
                break;
            default:
                screenX = x * GRID_SIZE_3D * camera3D.scale + centerX3D + camera3D.offsetX;
                screenY = centerY3D - y * GRID_SIZE_3D * camera3D.scale + camera3D.offsetY;
        }
    }
    
    return { x: screenX, y: screenY };
}

// Обработка нажатия кнопки мыши
function handleMouseDown3D(e) {
    const rect = canvas3D.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    
    // Проверка на правую кнопку мыши для перемещения камеры
    if (e.button === 2) {
        isRightMouseDown = true;
        lastMouseX = screenX;
        lastMouseY = screenY;
        canvas3D.style.cursor = 'grabbing';
        return;
    }
    
    // Логика для левой кнопки мыши
    if (e.button !== 0) return;
    
    const systemCoords = screenToSystem3D(screenX, screenY);
    const x = systemCoords.x;
    const y = systemCoords.y;
    const z = systemCoords.z;
    
    if (currentMode3D === 'create') {
        if (!isDrawing3D) {
            isDrawing3D = true;
            currentLine3D = {
                id: Date.now(),
                x1: x, y1: y, z1: z,
                x2: x, y2: y, z2: z,
                groupId: null
            };
            updateStatusBar3D(`Начальная точка: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
        } else {
            currentLine3D.x2 = x;
            currentLine3D.y2 = y;
            currentLine3D.z2 = z;
            lines3D.push(currentLine3D);
            
            isDrawing3D = false;
            currentLine3D = null;
            updateStatusBar3D(`Линия создана. Конечная точка: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
        }
        redrawCanvas3D();
    } 
    else if (currentMode3D === 'createPoint') {
        const newPoint = {
            id: Date.now(),
            x: x, y: y, z: z,
            groupId: null
        };
        points3D.push(newPoint);
        updateStatusBar3D(`Точка создана: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
        redrawCanvas3D();
    }
    else if (currentMode3D === 'edit') {
        const result = findLineOrPoint3D(x, y, z);
        if (result) {
            if (result.type === 'point') {
                selectedLine3D = null;
                dragPoint3D = { 
                    type: 'point', 
                    point: result.point,
                    originalCoords: { x: result.point.x, y: result.point.y, z: result.point.z }
                };
                updateStatusBar3D(`Выбрана точка для редактирования: (${result.point.x.toFixed(1)}, ${result.point.y.toFixed(1)}, ${result.point.z.toFixed(1)})`);
            } else {
                selectedLine3D = result.line;
                
                if (selectedLine3D.groupId !== null) {
                    selectedGroup3D = groups3D.find(g => g.id === selectedLine3D.groupId);
                    if (selectedGroup3D) {
                        const groupLinesCoords = selectedGroup3D.lines.map(line => ({
                            id: line.id,
                            x1: line.x1, y1: line.y1, z1: line.z1,
                            x2: line.x2, y2: line.y2, z2: line.z2
                        }));
                        
                        dragPoint3D = { 
                            type: 'group', 
                            point: result.point, 
                            line: result.line,
                            group: selectedGroup3D,
                            originalCoords: groupLinesCoords,
                            dragStart: { x, y, z }
                        };
                        updateStatusBar3D(`Выбрана группа для редактирования (${selectedGroup3D.lines.length} линий)`);
                    }
                } else {
                    selectedGroup3D = null;
                    dragPoint3D = { 
                        type: 'line', 
                        point: result.point, 
                        line: result.line,
                        originalCoords: {
                            x1: result.line.x1, y1: result.line.y1, z1: result.line.z1,
                            x2: result.line.x2, y2: result.line.y2, z2: result.line.z2
                        },
                        dragStart: { x, y, z }
                    };
                    updateStatusBar3D(`Выбрана линия для редактирования`);
                }
            }
        }
    }
    else if (currentMode3D === 'delete') {
        const line = findLine3D(x, y, z);
        if (line) {
            if (line.groupId !== null) {
                const group = groups3D.find(g => g.id === line.groupId);
                if (group) {
                    lines3D = lines3D.filter(l => l.groupId !== line.groupId);
                    groups3D = groups3D.filter(g => g.id !== line.groupId);
                    originalGroupCoordinates.delete(group.id);
                    if (selectedGroup3D && selectedGroup3D.id === line.groupId) selectedGroup3D = null;
                    updateStatusBar3D('Группа удалена');
                }
            } else {
                const index = lines3D.indexOf(line);
                if (index !== -1) {
                    lines3D.splice(index, 1);
                    updateStatusBar3D('Линия удалена');
                }
            }
            redrawCanvas3D();
        }
        
        const point = findPoint3D(x, y, z);
        if (point) {
            const index = points3D.indexOf(point);
            if (index !== -1) {
                points3D.splice(index, 1);
                updateStatusBar3D('Точка удалена');
                redrawCanvas3D();
            }
        }
    }
    else if (currentMode3D === 'group') {
        const line = findLine3D(x, y, z);
        if (line) {
            if (selectedLine3D && selectedLine3D !== line) {
                createGroupFromSelection(selectedLine3D, line);
                selectedLine3D = null;
            } else {
                selectedLine3D = line;
                updateStatusBar3D(`Линия выбрана для группировки. Выберите вторую линию или группу.`);
            }
            redrawCanvas3D();
        }
    }
}

// Обработка перемещения мыши
function handleMouseMove3D(e) {
    const rect = canvas3D.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    
    // Обработка перемещения камеры при зажатой правой кнопке
    if (isRightMouseDown) {
        const deltaX = screenX - lastMouseX;
        const deltaY = screenY - lastMouseY;
        
        camera3D.offsetX += deltaX;
        camera3D.offsetY += deltaY;
        
        lastMouseX = screenX;
        lastMouseY = screenY;
        
        redrawCanvas3D();
        return;
    }
    
    const systemCoords = screenToSystem3D(screenX, screenY);
    const x = systemCoords.x;
    const y = systemCoords.y;
    const z = systemCoords.z;
    
    updateCoordinatesStatus3D(x, y, z);
    
    if (currentMode3D === 'create' && isDrawing3D) {
        currentLine3D.x2 = x;
        currentLine3D.y2 = y;
        currentLine3D.z2 = z;
        redrawCanvas3D();
    }
    else if (currentMode3D === 'edit' && dragPoint3D) {
        if (dragPoint3D.type === 'line' && selectedLine3D) {
            const dx = x - dragPoint3D.dragStart.x;
            const dy = y - dragPoint3D.dragStart.y;
            const dz = z - dragPoint3D.dragStart.z;
            
            if (dragPoint3D.point === 'start') {
                selectedLine3D.x1 = dragPoint3D.originalCoords.x1 + dx;
                selectedLine3D.y1 = dragPoint3D.originalCoords.y1 + dy;
                selectedLine3D.z1 = dragPoint3D.originalCoords.z1 + dz;
            } else if (dragPoint3D.point === 'end') {
                selectedLine3D.x2 = dragPoint3D.originalCoords.x2 + dx;
                selectedLine3D.y2 = dragPoint3D.originalCoords.y2 + dy;
                selectedLine3D.z2 = dragPoint3D.originalCoords.z2 + dz;
            } else if (dragPoint3D.point === 'line') {
                selectedLine3D.x1 = dragPoint3D.originalCoords.x1 + dx;
                selectedLine3D.y1 = dragPoint3D.originalCoords.y1 + dy;
                selectedLine3D.z1 = dragPoint3D.originalCoords.z1 + dz;
                selectedLine3D.x2 = dragPoint3D.originalCoords.x2 + dx;
                selectedLine3D.y2 = dragPoint3D.originalCoords.y2 + dy;
                selectedLine3D.z2 = dragPoint3D.originalCoords.z2 + dz;
            }
            
            redrawCanvas3D();
        } 
        else if (dragPoint3D.type === 'group' && selectedGroup3D) {
            const dx = x - dragPoint3D.dragStart.x;
            const dy = y - dragPoint3D.dragStart.y;
            const dz = z - dragPoint3D.dragStart.z;
            
            selectedGroup3D.lines.forEach(line => {
                const original = dragPoint3D.originalCoords.find(c => c.id === line.id);
                if (original) {
                    line.x1 = original.x1 + dx;
                    line.y1 = original.y1 + dy;
                    line.z1 = original.z1 + dz;
                    line.x2 = original.x2 + dx;
                    line.y2 = original.y2 + dy;
                    line.z2 = original.z2 + dz;
                }
            });
            
            redrawCanvas3D();
        }
        else if (dragPoint3D.type === 'point') {
            dragPoint3D.point.x = x;
            dragPoint3D.point.y = y;
            dragPoint3D.point.z = z;
            redrawCanvas3D();
        }
    }
}

// Обработка отпускания кнопки мыши
function handleMouseUp3D(e) {
    if (e.button === 2) {
        isRightMouseDown = false;
        canvas3D.style.cursor = 'default';
    }
    
    if (currentMode3D === 'edit') {
        dragPoint3D = null;
    }
}

// Поиск линии под курсором в 3D
function findLine3D(x, y, z) {
    const TOLERANCE = 0.8;
    
    for (let i = lines3D.length - 1; i >= 0; i--) {
        const line = lines3D[i];
        
        if (distance3D(x, y, z, line.x1, line.y1, line.z1) < TOLERANCE ||
            distance3D(x, y, z, line.x2, line.y2, line.z2) < TOLERANCE) {
            return line;
        }
        
        if (isPointNearLine3D(x, y, z, line.x1, line.y1, line.z1, line.x2, line.y2, line.z2, TOLERANCE)) {
            return line;
        }
    }
    return null;
}

// Поиск точки под курсором
function findPoint3D(x, y, z) {
    const TOLERANCE = 0.5;
    
    for (let i = points3D.length - 1; i >= 0; i--) {
        const point = points3D[i];
        if (distance3D(x, y, z, point.x, point.y, point.z) < TOLERANCE) {
            return point;
        }
    }
    return null;
}

// Поиск линии или точки для редактирования в 3D
function findLineOrPoint3D(x, y, z) {
    const TOLERANCE = 0.5;
    
    const point = findPoint3D(x, y, z);
    if (point) {
        return { point: point, type: 'point' };
    }
    
    for (let i = lines3D.length - 1; i >= 0; i--) {
        const line = lines3D[i];
        
        if (distance3D(x, y, z, line.x1, line.y1, line.z1) < TOLERANCE) {
            return { line: line, point: 'start', type: 'line' };
        }
        if (distance3D(x, y, z, line.x2, line.y2, line.z2) < TOLERANCE) {
            return { line: line, point: 'end', type: 'line' };
        }
        
        if (isPointNearLine3D(x, y, z, line.x1, line.y1, line.z1, line.x2, line.y2, line.z2, TOLERANCE)) {
            return { line: line, point: 'line', type: 'line' };
        }
    }
    return null;
}

// Проверка близости точки к линии в 3D
function isPointNearLine3D(px, py, pz, x1, y1, z1, x2, y2, z2, tolerance = 0.5) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    
    const ax = px - x1;
    const ay = py - y1;
    const az = pz - z1;
    
    const lineLength = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (lineLength < 0.001) return false;
    
    const t = (ax * dx + ay * dy + az * dz) / (lineLength * lineLength);
    
    let closestX, closestY, closestZ;
    
    if (t < 0) {
        closestX = x1;
        closestY = y1;
        closestZ = z1;
    } else if (t > 1) {
        closestX = x2;
        closestY = y2;
        closestZ = z2;
    } else {
        closestX = x1 + t * dx;
        closestY = y1 + t * dy;
        closestZ = z1 + t * dz;
    }
    
    const dist = distance3D(px, py, pz, closestX, closestY, closestZ);
    return dist < tolerance;
}

// Вычисление расстояния между двумя точками в 3D
function distance3D(x1, y1, z1, x2, y2, z2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2 + (z2 - z1) ** 2);
}

// Создание группы из выбранных элементов
function createGroupFromSelection(line1, line2) {
    let targetGroup = null;
    let linesToAdd = [];
    
    if (line1.groupId === null) {
        linesToAdd.push(line1);
    } else {
        const group1 = groups3D.find(g => g.id === line1.groupId);
        if (group1) {
            linesToAdd.push(...group1.lines);
        }
    }
    
    if (line2.groupId === null) {
        linesToAdd.push(line2);
    } else {
        const group2 = groups3D.find(g => g.id === line2.groupId);
        if (group2) {
            linesToAdd.push(...group2.lines);
        }
    }
    
    linesToAdd = linesToAdd.filter((line, index, self) => 
        index === self.findIndex(l => l.id === line.id)
    );
    
    if (line1.groupId !== null) {
        targetGroup = groups3D.find(g => g.id === line1.groupId);
    } else if (line2.groupId !== null) {
        targetGroup = groups3D.find(g => g.id === line2.groupId);
    } else {
        targetGroup = {
            id: Date.now(),
            lines: []
        };
        groups3D.push(targetGroup);
    }
    
    let addedCount = 0;
    for (const line of linesToAdd) {
        if (line.groupId !== targetGroup.id) {
            if (line.groupId !== null) {
                const oldGroup = groups3D.find(g => g.id === line.groupId);
                if (oldGroup && oldGroup.id !== targetGroup.id) {
                    oldGroup.lines = oldGroup.lines.filter(l => l.id !== line.id);
                    if (oldGroup.lines.length === 0) {
                        groups3D = groups3D.filter(g => g.id !== oldGroup.id);
                        originalGroupCoordinates.delete(oldGroup.id);
                    }
                }
            }
            
            line.groupId = targetGroup.id;
            if (!targetGroup.lines.some(l => l.id === line.id)) {
                targetGroup.lines.push(line);
                addedCount++;
            }
        }
    }
    
    // Сохраняем исходные координаты новой группы
    saveOriginalGroupCoordinates(targetGroup);
    
    selectedGroup3D = targetGroup;
    
    let operationType = '';
    if (line1.groupId === null && line2.groupId === null) {
        operationType = 'Создана новая группа из линий';
    } else if (line1.groupId !== null && line2.groupId !== null) {
        operationType = 'Группы объединены';
    } else {
        operationType = 'Линия добавлена в существующую группу';
    }
    
    updateStatusBar3D(`${operationType}. Группа содержит ${targetGroup.lines.length} линий`);
    redrawCanvas3D();
}

// Обновление статусной строки с координатами 3D и уравнениями прямых
function updateCoordinatesStatus3D(x, y, z) {
    const line = findLine3D(x, y, z);
    if (line) {
        const Px = line.x2 - line.x1;
        const Py = line.y2 - line.y1;
        const Pz = line.z2 - line.z1;
        
        updateStatusBar3D(
            `Уравнение прямой: X = (${line.x1.toFixed(1)}, ${line.y1.toFixed(1)}, ${line.z1.toFixed(1)}) + ` +
            `(${Px.toFixed(1)}, ${Py.toFixed(1)}, ${Pz.toFixed(1)}) * t | ` +
            `Координаты: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) | Текущая Z: ${currentZ.toFixed(1)}`
        );
    } else {
        const point = findPoint3D(x, y, z);
        if (point) {
            updateStatusBar3D(`Точка: (${point.x.toFixed(1)}, ${point.y.toFixed(1)}, ${point.z.toFixed(1)}) | Текущая Z: ${currentZ.toFixed(1)}`);
        } else {
            updateStatusBar3D(`Координаты: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) | Текущая Z: ${currentZ.toFixed(1)}`);
        }
    }
}

function updateStatusBar3D(text) {
    if (statusBar3D) {
        statusBar3D.textContent = text;
    }
}

// Создание точки через диалог
function showCreatePointDialog() {
    hideAllDialogs3D();
    document.getElementById('createPointDialog3D').style.display = 'block';
}

// Создание линии через диалог
function showCreateLineManualDialog() {
    hideAllDialogs3D();
    document.getElementById('createLineManualDialog3D').style.display = 'block';
}

// Создание куба
function showCreateCubeDialog() {
    hideAllDialogs3D();
    document.getElementById('createCubeDialog3D').style.display = 'block';
}

// Функция создания точки через диалог
function createPointFromDialog() {
    const x = parseFloat(document.getElementById('pointX').value) || 0;
    const y = parseFloat(document.getElementById('pointY').value) || 0;
    const z = parseFloat(document.getElementById('pointZ').value) || 0;
    
    const newPoint = {
        id: Date.now(),
        x: x, y: y, z: z,
        groupId: null
    };
    points3D.push(newPoint);
    
    hideAllDialogs3D();
    updateStatusBar3D(`Точка создана: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
    redrawCanvas3D();
}

// Функция создания линии через диалог
function createLineFromDialog() {
    const x1 = parseFloat(document.getElementById('lineX1').value) || 0;
    const y1 = parseFloat(document.getElementById('lineY1').value) || 0;
    const z1 = parseFloat(document.getElementById('lineZ1').value) || 0;
    const x2 = parseFloat(document.getElementById('lineX2').value) || 0;
    const y2 = parseFloat(document.getElementById('lineY2').value) || 0;
    const z2 = parseFloat(document.getElementById('lineZ2').value) || 0;
    
    const newLine = {
        id: Date.now(),
        x1: x1, y1: y1, z1: z1,
        x2: x2, y2: y2, z2: z2,
        groupId: null
    };
    lines3D.push(newLine);
    
    hideAllDialogs3D();
    updateStatusBar3D(`Линия создана от (${x1.toFixed(1)}, ${y1.toFixed(1)}, ${z1.toFixed(1)}) до (${x2.toFixed(1)}, ${y2.toFixed(1)}, ${z2.toFixed(1)})`);
    redrawCanvas3D();
}

// Функция создания куба
function createCubeFromDialog() {
    const sideLength = parseFloat(document.getElementById('cubeSide').value) || 2;
    createCube(sideLength);
    hideAllDialogs3D();
}

function createCube(sideLength) {
    const cubeGroup = {
        id: Date.now(),
        lines: []
    };
    groups3D.push(cubeGroup);
    
    const x0 = 0, y0 = 0, z0 = 0;
    const size = sideLength;
    
    const vertices = [
        [x0, y0, z0],                    // A 0
        [x0 + size, y0, z0],             // B 1
        [x0 + size, y0 + size, z0],      // C 2
        [x0, y0 + size, z0],             // D 3
        [x0, y0, z0 + size],             // E 4
        [x0 + size, y0, z0 + size],      // F 5
        [x0 + size, y0 + size, z0 + size], // G 6
        [x0, y0 + size, z0 + size]       // H 7
    ];
    
    const edges = [
        [0, 1], [1, 2], [2, 3], [3, 0], // Нижняя грань
        [4, 5], [5, 6], [6, 7], [7, 4], // Верхняя грань
        [0, 4], [1, 5], [2, 6], [3, 7]  // Вертикальные рёбра
    ];
    
    edges.forEach(edge => {
        const [i1, i2] = edge;
        const v1 = vertices[i1];
        const v2 = vertices[i2];
        
        const newLine = {
            id: Date.now() + Math.random(),
            x1: v1[0], y1: v1[1], z1: v1[2],
            x2: v2[0], y2: v2[1], z2: v2[2],
            groupId: cubeGroup.id
        };
        lines3D.push(newLine);
        cubeGroup.lines.push(newLine);
    });
    
    // Сохраняем исходные координаты куба
    saveOriginalGroupCoordinates(cubeGroup);
    
    selectedGroup3D = cubeGroup;
    
    updateStatusBar3D(`Куб создан со стороной ${sideLength}. Группа автоматически выбрана для преобразований.`);
    redrawCanvas3D();
}

// ПРЕОБРАЗОВАНИЯ TSRMP для 3D

// ПЕРЕМЕЩЕНИЕ (Translate)
function applyTranslate3D(group, dx, dy, dz) {
    group.lines.forEach(line => {
        line.x1 += dx;
        line.y1 += dy;
        line.z1 += dz;
        line.x2 += dx;
        line.y2 += dy;
        line.z2 += dz;
    });
}

// МАСШТАБИРОВАНИЕ (Scale)
function applyScale3D(group, scaleX, scaleY, scaleZ) {
    const center = { x: 0, y: 0, z: 0 };
    
    group.lines.forEach(line => {
        let x1 = line.x1 - center.x;
        let y1 = line.y1 - center.y;
        let z1 = line.z1 - center.z;
        let x2 = line.x2 - center.x;
        let y2 = line.y2 - center.y;
        let z2 = line.z2 - center.z;
        
        x1 *= scaleX;
        y1 *= scaleY;
        z1 *= scaleZ;
        x2 *= scaleX;
        y2 *= scaleY;
        z2 *= scaleZ;
        
        line.x1 = x1 + center.x;
        line.y1 = y1 + center.y;
        line.z1 = z1 + center.z;
        line.x2 = x2 + center.x;
        line.y2 = y2 + center.y;
        line.z2 = z2 + center.z;
    });
}

// ПОВОРОТ (Rotate)
function applyRotate3D(group, angleX, angleY, angleZ) {
    const center = { x: 0, y: 0, z: 0 };
    
    const radX = angleX * Math.PI / 180;
    const radY = angleY * Math.PI / 180;
    const radZ = angleZ * Math.PI / 180;
    
    group.lines.forEach(line => {
        [line.x1, line.y1, line.z1] = rotatePoint3D(line.x1, line.y1, line.z1, center, radX, radY, radZ);
        [line.x2, line.y2, line.z2] = rotatePoint3D(line.x2, line.y2, line.z2, center, radX, radY, radZ);
    });
}

// Вращение точки в 3D пространстве
function rotatePoint3D(x, y, z, center, radX, radY, radZ) {
    let x1 = x - center.x;
    let y1 = y - center.y;
    let z1 = z - center.z;
    
    if (radX !== 0) {
        const cosX = Math.cos(radX);
        const sinX = Math.sin(radX);
        const newY = y1 * cosX - z1 * sinX;
        const newZ = y1 * sinX + z1 * cosX;
        y1 = newY;
        z1 = newZ;
    }
    
    if (radY !== 0) {
        const cosY = Math.cos(radY);
        const sinY = Math.sin(radY);
        const newX = x1 * cosY + z1 * sinY;
        const newZ = -x1 * sinY + z1 * cosY;
        x1 = newX;
        z1 = newZ;
    }
    
    if (radZ !== 0) {
        const cosZ = Math.cos(radZ);
        const sinZ = Math.sin(radZ);
        const newX = x1 * cosZ - y1 * sinZ;
        const newY = x1 * sinZ + y1 * cosZ;
        x1 = newX;
        y1 = newY;
    }
    
    return [x1 + center.x, y1 + center.y, z1 + center.z];
}

// ЗЕРКАЛЬНОЕ ОТРАЖЕНИЕ (Mirror)
function applyMirror3D(group, axis) {
    const center = { x: 0, y: 0, z: 0 };
    
    group.lines.forEach(line => {
        let x1 = line.x1 - center.x;
        let y1 = line.y1 - center.y;
        let z1 = line.z1 - center.z;
        let x2 = line.x2 - center.x;
        let y2 = line.y2 - center.y;
        let z2 = line.z2 - center.z;
        
        if (axis === 'x') {
            x1 = -x1;
            x2 = -x2;
        } else if (axis === 'y') {
            y1 = -y1;
            y2 = -y2;
        } else if (axis === 'z') {
            z1 = -z1;
            z2 = -z2;
        } else if (axis === 'xy') {
            x1 = -x1; y1 = -y1;
            x2 = -x2; y2 = -y2;
        } else if (axis === 'xyz') {
            x1 = -x1; y1 = -y1; z1 = -z1;
            x2 = -x2; y2 = -y2; z2 = -z2;
        }
        
        line.x1 = x1 + center.x;
        line.y1 = y1 + center.y;
        line.z1 = z1 + center.z;
        line.x2 = x2 + center.x;
        line.y2 = y2 + center.y;
        line.z2 = z2 + center.z;
    });
}

// Функция для отрисовки точек схода и линий-продолжений
function drawVanishingPoints() {
    if (vanishingPoints.length === 0) return;
    
    ctx3D.fillStyle = '#ff00ff';
    ctx3D.font = '12px Arial';
    
    // Рисуем линии-продолжения к точкам схода
    ctx3D.strokeStyle = 'rgba(255, 0, 255, 0.3)';
    ctx3D.lineWidth = 1;
    ctx3D.setLineDash([5, 5]);
    
    vanishingLines.forEach(line => {
        const start = systemToScreen3D(line.x1, line.y1, line.z1);
        const end = systemToScreen3D(line.x2, line.y2, line.z2);
        
        ctx3D.beginPath();
        ctx3D.moveTo(start.x, start.y);
        ctx3D.lineTo(end.x, end.y);
        ctx3D.stroke();
    });
    
    ctx3D.setLineDash([]);
    
    // Рисуем точки схода
    vanishingPoints.forEach(point => {
        const screenPos = systemToScreen3D(point.x, point.y, point.z);
        
        // Рисуем точку схода
        ctx3D.beginPath();
        ctx3D.arc(screenPos.x, screenPos.y, 6, 0, Math.PI * 2);
        ctx3D.fillStyle = '#ff00ff';
        ctx3D.fill();
        
        // Подписываем точку схода
        ctx3D.fillStyle = '#ff00ff';
        ctx3D.fillText(point.name, screenPos.x + 8, screenPos.y - 8);
        
        // Показываем координаты в клетках
        const cellsX = point.x.toFixed(1);
        const cellsY = point.y.toFixed(1);
        ctx3D.fillText(`(${cellsX}, ${cellsY})`, screenPos.x + 8, screenPos.y + 15);
    });
}

// Диалоговые окна для 3D
function showTranslateDialog3D() {
    if (!checkGroupSelected3D()) return;
    hideAllDialogs3D();
    document.getElementById('translateDialog3D').style.display = 'block';
}

function showScaleDialog3D() {
    if (!checkGroupSelected3D()) return;
    hideAllDialogs3D();
    document.getElementById('scaleDialog3D').style.display = 'block';
}

function showRotateDialog3D() {
    if (!checkGroupSelected3D()) return;
    hideAllDialogs3D();
    document.getElementById('rotateDialog3D').style.display = 'block';
}

function showMirrorDialog3D() {
    if (!checkGroupSelected3D()) return;
    hideAllDialogs3D();
    document.getElementById('mirrorDialog3D').style.display = 'block';
}

function showProjectDialog3D() {
    if (!checkGroupSelected3D()) return;
    hideAllDialogs3D();
    
    document.getElementById('projectionPhi').value = 30;
    document.getElementById('projectionTheta').value = 60;
    
    document.getElementById('projectDialog3D').style.display = 'block';
}

function hideAllDialogs3D() {
    const dialogs = [
        'translateDialog3D', 'scaleDialog3D', 'rotateDialog3D', 
        'mirrorDialog3D', 'projectDialog3D', 'createPointDialog3D',
        'createLineManualDialog3D', 'createCubeDialog3D'
    ];
    dialogs.forEach(id => {
        const dialog = document.getElementById(id);
        if (dialog) dialog.style.display = 'none';
    });
}

function checkGroupSelected3D() {
    if (selectedGroup3D === null) {
        updateStatusBar3D('Сначала выберите группу для редактирования (режим редактирования)');
        return false;
    }
    return true;
}

function applyTransformFromDialog3D(e) {
    const dialog = e.target.closest('.dialog');
    const dialogId = dialog.id;
    
    let message = '';
    
    try {
        switch(dialogId) {
            case 'translateDialog3D':
                if (!checkGroupSelected3D()) {
                    hideAllDialogs3D();
                    return;
                }
                const dx = parseFloat(document.getElementById('translateX3D').value) || 0;
                const dy = parseFloat(document.getElementById('translateY3D').value) || 0;
                const dz = parseFloat(document.getElementById('translateZ3D').value) || 0;
                applyTranslate3D(selectedGroup3D, dx, dy, dz);
                message = `Применено перемещение: (${dx}, ${dy}, ${dz})`;
                break;
                
            case 'scaleDialog3D':
                if (!checkGroupSelected3D()) {
                    hideAllDialogs3D();
                    return;
                }
                const scaleX = parseFloat(document.getElementById('scaleX3D').value) || 1;
                const scaleY = parseFloat(document.getElementById('scaleY3D').value) || 1;
                const scaleZ = parseFloat(document.getElementById('scaleZ3D').value) || 1;
                applyScale3D(selectedGroup3D, scaleX, scaleY, scaleZ);
                message = `Применено масштабирование: X=${scaleX}, Y=${scaleY}, Z=${scaleZ}`;
                break;
                
            case 'rotateDialog3D':
                if (!checkGroupSelected3D()) {
                    hideAllDialogs3D();
                    return;
                }
                const angleX = parseFloat(document.getElementById('rotateX3D').value) || 0;
                const angleY = parseFloat(document.getElementById('rotateY3D').value) || 0;
                const angleZ = parseFloat(document.getElementById('rotateZ3D').value) || 0;
                applyRotate3D(selectedGroup3D, angleX, angleY, angleZ);
                message = `Применен поворот: X=${angleX}°, Y=${angleY}°, Z=${angleZ}°`;
                break;
                
            case 'mirrorDialog3D':
                if (!checkGroupSelected3D()) {
                    hideAllDialogs3D();
                    return;
                }
                const axis = document.querySelector('input[name="mirrorAxis3D"]:checked').value;
                applyMirror3D(selectedGroup3D, axis);
                message = `Применено зеркальное отражение: ${getMirrorAxisName(axis)}`;
                break;
                
            case 'projectDialog3D':
                if (!checkGroupSelected3D()) {
                    hideAllDialogs3D();
                    return;
                }
                const phi = parseFloat(document.getElementById('projectionPhi').value) || 30;
                const theta = parseFloat(document.getElementById('projectionTheta').value) || 60;
                const zc = parseFloat(document.getElementById('projectionZc').value) || 10;
                applyProjection3D(selectedGroup3D, phi, theta, zc);
                message = `Применено триметрическое проецирование: φ=${phi}°, θ=${theta}°, zc=${zc}`;
                break;
                
            case 'createPointDialog3D':
                createPointFromDialog();
                return;
                
            case 'createLineManualDialog3D':
                createLineFromDialog();
                return;
                
            case 'createCubeDialog3D':
                createCubeFromDialog();
                return;
        }
        
        hideAllDialogs3D();
        redrawCanvas3D();
        updateStatusBar3D(message);
        
    } catch (error) {
        console.error('Ошибка при применении преобразования:', error);
        updateStatusBar3D('Ошибка при применении преобразования: ' + error.message);
    }
}

// Вспомогательные функции для имен преобразований
function getMirrorAxisName(axis) {
    const names = {
        'x': 'относительно плоскости YZ',
        'y': 'относительно плоскости XZ',
        'z': 'относительно плоскости XY',
        'xy': 'относительно начала в плоскости XY',
        'xyz': 'относительно начала координат'
    };
    return names[axis] || axis;
}

function getProjectionName(type) {
    const names = {
        'isometric': trimetricParams.isProjected ? 'триметрическая' : 'изометрическая',
        'xy': 'вид сверху (XY)',
        'xz': 'вид спереди (XZ)', 
        'yz': 'вид сбоку (YZ)'
    };
    return names[type] || type;
}

// Перерисовка 3D сцены
function redrawCanvas3D() {
    if (!ctx3D) return;
    
    ctx3D.clearRect(0, 0, canvas3D.width, canvas3D.height);
    
    drawCoordinateSystem3D();
    
    // Рисуем точки
    points3D.forEach(point => {
        drawPoint3D(point);
    });
    
    // Рисуем линии
    lines3D.forEach(line => {
        drawLine3D(line);
    });
    
    if (currentMode3D === 'create' && isDrawing3D && currentLine3D) {
        drawLine3D(currentLine3D, true);
    }
    
    // Подсветка выбранной линии
    if (selectedLine3D) {
        highlightLine3D(selectedLine3D);
        
        if (selectedLine3D.groupId !== null) {
            const group = groups3D.find(g => g.id === selectedLine3D.groupId);
            if (group) {
                group.lines.forEach(line => {
                    if (line !== selectedLine3D) {
                        highlightLine3D(line, '#ffa500');
                    }
                });
            }
        }
    }
    
    // Рисуем точки схода и линии-продолжения после применения проецирования
    drawVanishingPoints();
}

// Рисование линии в 3D
function drawLine3D(line, isCurrent = false) {
    const start = systemToScreen3D(line.x1, line.y1, line.z1);
    const end = systemToScreen3D(line.x2, line.y2, line.z2);
    
    ctx3D.beginPath();
    ctx3D.moveTo(start.x, start.y);
    ctx3D.lineTo(end.x, end.y);
    
    if (line.groupId !== null) {
        ctx3D.strokeStyle = isCurrent ? '#ff9900' : '#ff6600';
        ctx3D.lineWidth = 3;
    } else {
        ctx3D.strokeStyle = isCurrent ? '#00ff00' : '#ffffff';
        ctx3D.lineWidth = 2;
    }
    
    ctx3D.stroke();
    
    if ((currentMode3D === 'edit' || isCurrent) && line.groupId === null) {
        drawPoint3D(start.x, start.y, '#ff0000');
        drawPoint3D(end.x, end.y, '#ff0000');
    }
}

// Рисование точки
function drawPoint3D(x, y, color) {
    ctx3D.beginPath();
    ctx3D.arc(x, y, 5, 0, Math.PI * 2);
    ctx3D.fillStyle = color;
    ctx3D.fill();
}

// Рисование точки из объекта
function drawPoint3D(point) {
    const screenPos = systemToScreen3D(point.x, point.y, point.z);
    ctx3D.beginPath();
    ctx3D.arc(screenPos.x, screenPos.y, 4, 0, Math.PI * 2);
    ctx3D.fillStyle = point.groupId !== null ? '#ff9900' : '#ffff00';
    ctx3D.fill();
}

// Подсветка линии
function highlightLine3D(line, color = '#ffff00') {
    const start = systemToScreen3D(line.x1, line.y1, line.z1);
    const end = systemToScreen3D(line.x2, line.y2, line.z2);
    
    ctx3D.beginPath();
    ctx3D.moveTo(start.x, start.y);
    ctx3D.lineTo(end.x, end.y);
    ctx3D.strokeStyle = color;
    ctx3D.lineWidth = 4;
    ctx3D.stroke();
    
    if (line.groupId === null) {
        drawPoint3D(start.x, start.y, color);
        drawPoint3D(end.x, end.y, color);
    }
}

// Рисование системы координат 3D
function drawCoordinateSystem3D() {
    // Сетка
    ctx3D.strokeStyle = 'rgba(100, 100, 255, 0.2)';
    ctx3D.lineWidth = 1;
    
    const gridStep = GRID_SIZE_3D * camera3D.scale;
    const startX = (centerX3D + camera3D.offsetX) % gridStep;
    const startY = (centerY3D + camera3D.offsetY) % gridStep;
    
    for (let x = startX; x < canvas3D.width; x += gridStep) {
        ctx3D.beginPath();
        ctx3D.moveTo(x, 0);
        ctx3D.lineTo(x, canvas3D.height);
        ctx3D.stroke();
    }
    
    for (let y = startY; y < canvas3D.height; y += gridStep) {
        ctx3D.beginPath();
        ctx3D.moveTo(0, y);
        ctx3D.lineTo(canvas3D.width, y);
        ctx3D.stroke();
    }
    
    // Оси координат
    ctx3D.lineWidth = 2;
    
    const origin = systemToScreen3D(0, 0, 0);
    
    ctx3D.fillStyle = '#ffffff';
    ctx3D.fillText('O (0,0,0)', origin.x + 8, origin.y - 5);
    
    if (!trimetricParams.isProjected || camera3D.projection !== 'isometric') {
        switch (camera3D.projection) {
            case 'isometric':
                drawAxis('x', 5, 0, 0, '#ff4444', 'X');
                drawAxis('y', 0, 5, 0, '#44ff44', 'Y');
                drawAxis('z', 0, 0, 5, '#4444ff', 'Z');
                break;
            case 'xy':
                drawAxis('x', 5, 0, 0, '#ff4444', 'X');
                drawAxis('y', 0, 5, 0, '#44ff44', 'Y');
                break;
            case 'xz':
                drawAxis('x', 5, 0, 0, '#ff4444', 'X');
                drawAxis('z', 0, 0, 5, '#4444ff', 'Z');
                break;
            case 'yz':
                drawAxis('y', 0, 5, 0, '#44ff44', 'Y');
                drawAxis('z', 0, 0, 5, '#4444ff', 'Z');
                break;
        }
    } else {
        drawAxis('x', 5, 0, 0, '#ff4444', 'X');
        drawAxis('y', 0, 5, 0, '#44ff44', 'Y');
    }
    
    function drawAxis(axis, x, y, z, color, label) {
        const start = systemToScreen3D(0, 0, 0);
        const end = systemToScreen3D(x, y, z);
        
        ctx3D.strokeStyle = color;
        ctx3D.beginPath();
        ctx3D.moveTo(start.x, start.y);
        ctx3D.lineTo(end.x, end.y);
        ctx3D.stroke();
        
        ctx3D.fillStyle = color;
        ctx3D.font = '14px Arial';
        
        switch (axis) {
            case 'x':
                ctx3D.fillText(label, end.x + 5, end.y);
                break;
            case 'y':
                ctx3D.fillText(label, end.x, end.y - 5);
                break;
            case 'z':
                ctx3D.fillText(label, end.x - 5, end.y + 15);
                break;
        }
    }
    
    ctx3D.fillStyle = '#ffff00';
    ctx3D.fillText(`Текущая Z: ${currentZ.toFixed(1)}`, 10, 20);
    ctx3D.fillText(`Проекция: ${getProjectionName(camera3D.projection)}`, 10, 40);
    
    if (selectedGroup3D) {
        ctx3D.fillStyle = '#ff9900';
        ctx3D.fillText(`Выбрана группа: ${selectedGroup3D.lines.length} линий`, 10, 60);
    }
    
    if (vanishingPoints.length > 0) {
        ctx3D.fillStyle = '#ff00ff';
        ctx3D.fillText(`Точки схода: ${vanishingPoints.length}`, 10, 80);
        
        vanishingPoints.forEach((point, index) => {
            const cellsX = point.x.toFixed(1);
            const cellsY = point.y.toFixed(1);
            ctx3D.fillText(`${point.name}: (${cellsX}, ${cellsY})`, 10, 100 + index * 15);
        });
    }
}

// Установка активного режима
function setMode3D(mode) {
    currentMode3D = mode;
    
    document.querySelectorAll('#editor3DContainer .mode-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    const modeBtn = document.getElementById(mode + 'Mode3D');
    if (modeBtn) {
        modeBtn.classList.add('active');
    }
    
    isDrawing3D = false;
    currentLine3D = null;
    
    if (mode !== 'group') {
        selectedLine3D = null;
    }
    
    dragPoint3D = null;
    
    hideAllDialogs3D();
    
    updateStatusBar3D('Режим: ' + getModeName3D(mode) + ` | Z: ${currentZ.toFixed(1)}`);
    
    redrawCanvas3D();
}

// Получение читаемого имени режима
function getModeName3D(mode) {
    const names = {
        'create': 'Создание линий',
        'createPoint': 'Создание точек',
        'edit': 'Редактирование',
        'delete': 'Удаление',
        'group': 'Группировка'
    };
    return names[mode] || mode;
}

// Управление камерой
function resetCamera3D() {
    camera3D.scale = 1;
    camera3D.offsetX = 0;
    camera3D.offsetY = 0;
    camera3D.projection = 'isometric';
    
    // Восстанавливаем исходные координаты всех групп
    if (trimetricParams.isProjected) {
        groups3D.forEach(group => {
            restoreOriginalGroupCoordinates(group);
        });
    }
    
    // Сбрасываем точки схода
    vanishingPoints = [];
    vanishingLines = [];
    trimetricParams.isProjected = false;
    
    redrawCanvas3D();
    updateStatusBar3D('Камера сброшена. Исходные координаты восстановлены.');
}

function toggleProjection3D() {
    const projections = ['isometric', 'xy', 'xz', 'yz'];
    const currentIndex = projections.indexOf(camera3D.projection);
    camera3D.projection = projections[(currentIndex + 1) % projections.length];
    redrawCanvas3D();
    updateStatusBar3D(`Проекция изменена: ${getProjectionName(camera3D.projection)}`);
}

// Группировка
function ungroupSelected3D() {
    if (selectedGroup3D !== null) {
        selectedGroup3D.lines.forEach(line => {
            line.groupId = null;
        });
        
        groups3D = groups3D.filter(g => g.id !== selectedGroup3D.id);
        originalGroupCoordinates.delete(selectedGroup3D.id);
        selectedGroup3D = null;
        redrawCanvas3D();
        updateStatusBar3D('Группа разгруппирована');
    }
}

function clearAllGroups3D() {
    lines3D.forEach(line => {
        line.groupId = null;
    });
    
    groups3D = [];
    originalGroupCoordinates.clear();
    selectedGroup3D = null;
    redrawCanvas3D();
    updateStatusBar3D('Все группы удалены');
}
// Функции сохранения и загрузки для 3D редактора

function saveScene3D() {
    const sceneData = {
        lines: lines3D,
        points: points3D,
        groups: groups3D,
        camera: camera3D,
        trimetricParams: trimetricParams,
        currentZ: currentZ,
        originalGroupCoordinates: Array.from(originalGroupCoordinates.entries()),
        version: '1.0',
        timestamp: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(sceneData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `scene_3d_${new Date().toISOString().slice(0,10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    updateStatusBar3D(`Сцена сохранена в файл: ${exportFileDefaultName}`);
}

function loadScene3D(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const sceneData = JSON.parse(e.target.result);
            
            // Проверяем версию
            if (!sceneData.version || sceneData.version !== '1.0') {
                updateStatusBar3D('Ошибка: Неподдерживаемый формат файла');
                return;
            }
            
            // Очищаем текущую сцену
            lines3D = [];
            points3D = [];
            groups3D = [];
            originalGroupCoordinates.clear();
            selectedLine3D = null;
            selectedGroup3D = null;
            currentGroup3D = null;
            vanishingPoints = [];
            vanishingLines = [];
            
            // Загружаем линии
            if (sceneData.lines && Array.isArray(sceneData.lines)) {
                lines3D = sceneData.lines;
            }
            
            // Загружаем точки
            if (sceneData.points && Array.isArray(sceneData.points)) {
                points3D = sceneData.points;
            }
            
            // Загружаем группы
            if (sceneData.groups && Array.isArray(sceneData.groups)) {
                groups3D = sceneData.groups;
                
                // Восстанавливаем связи линий с группами
                groups3D.forEach(group => {
                    group.lines = group.lines.map(lineData => {
                        // Находим соответствующую линию в массиве lines3D
                        const line = lines3D.find(l => l.id === lineData.id);
                        if (line) {
                            line.groupId = group.id;
                            return line;
                        }
                        return lineData;
                    }).filter(line => line !== null);
                });
            }
            
            // Загружаем состояние камеры
            if (sceneData.camera) {
                camera3D = sceneData.camera;
            }
            
            // Загружаем параметры триметрической проекции
            if (sceneData.trimetricParams) {
                trimetricParams = sceneData.trimetricParams;
            }
            
            // Загружаем текущую Z координату
            if (sceneData.currentZ !== undefined) {
                currentZ = sceneData.currentZ;
                document.getElementById('currentZValue3D').textContent = currentZ.toFixed(1);
            }
            
            // Восстанавливаем исходные координаты групп
            if (sceneData.originalGroupCoordinates && Array.isArray(sceneData.originalGroupCoordinates)) {
                originalGroupCoordinates = new Map(sceneData.originalGroupCoordinates);
            }
            
            // Сбрасываем состояние редактора
            isDrawing3D = false;
            currentLine3D = null;
            dragPoint3D = null;
            
            redrawCanvas3D();
            updateStatusBar3D(`Сцена загружена. Линий: ${lines3D.length}, Точек: ${points3D.length}, Групп: ${groups3D.length}`);
            
        } catch (error) {
            console.error('Ошибка загрузки сцены:', error);
            updateStatusBar3D('Ошибка при загрузке файла: ' + error.message);
        }
    };
    
    reader.readAsText(file);
}

function setupFileControls3D() {
    // Создаем контейнер для кнопок управления файлами
    const toolbar = document.querySelector('#editor3DContainer .toolbar');
    if (!toolbar) return;
    
    // Проверяем, есть ли уже кнопки
    if (document.getElementById('fileControls3D')) {
        return;
    }
    
    const fileControlsHTML = `
        <div id="fileControls3D">
            <h2>Управление файлами</h2>
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <button class="mode-btn" id="saveSceneBtn3D" style="background: linear-gradient(to right, #00b09b, #96c93d);">
                    <i class="fas fa-save"></i> Сохранить сцену
                </button>
                <label class="mode-btn" for="loadSceneInput3D" style="background: linear-gradient(to right, #667eea, #764ba2); cursor: pointer; text-align: center;">
                    <i class="fas fa-folder-open"></i> Загрузить сцену
                    <input type="file" id="loadSceneInput3D" accept=".json" style="display: none;">
                </label>
                <button class="mode-btn" id="clearSceneBtn3D" style="background: linear-gradient(to right, #ff416c, #ff4b2b);">
                    <i class="fas fa-trash"></i> Очистить сцену
                </button>
            </div>
        </div>
    `;
    
    // Вставляем после camera-controls или в конец тулбара
    const cameraControls = toolbar.querySelector('.camera-controls');
    if (cameraControls) {
        cameraControls.insertAdjacentHTML('afterend', fileControlsHTML);
    } else {
        toolbar.insertAdjacentHTML('beforeend', fileControlsHTML);
    }
    
    // Добавляем обработчики событий
    document.getElementById('saveSceneBtn3D').addEventListener('click', saveScene3D);
    
    const loadInput = document.getElementById('loadSceneInput3D');
    loadInput.addEventListener('change', loadScene3D);
    
    document.getElementById('clearSceneBtn3D').addEventListener('click', clearScene3D);
}

function clearScene3D() {
    if (confirm('Вы уверены, что хотите очистить всю сцену? Все несохраненные изменения будут потеряны.')) {
        lines3D = [];
        points3D = [];
        groups3D = [];
        originalGroupCoordinates.clear();
        selectedLine3D = null;
        selectedGroup3D = null;
        currentGroup3D = null;
        isDrawing3D = false;
        currentLine3D = null;
        dragPoint3D = null;
        vanishingPoints = [];
        vanishingLines = [];
        currentZ = 0;
        
        // Сбрасываем камеру и параметры проекции
        camera3D = {
            scale: 1,
            offsetX: 0,
            offsetY: 0,
            projection: 'isometric'
        };
        
        trimetricParams = {
            phi: 30 * Math.PI / 180,
            theta: 60 * Math.PI / 180,
            zc: 5,
            isProjected: false
        };
        
        document.getElementById('currentZValue3D').textContent = '0.0';
        
        redrawCanvas3D();
        updateStatusBar3D('Сцена очищена');
    }
}
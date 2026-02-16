// Основные переменные 2D редактора
let canvas2D, ctx2D, statusBar2D;

// Центр координат и масштаб
let centerX2D, centerY2D;
const GRID_SIZE_2D = 20;

// Массивы для хранения данных
let lines2D = [];
let groups2D = [];
let currentGroup2D = null;

// Переменные состояния
let currentMode2D = 'create';
let isDrawing2D = false;
let currentLine2D = null;
let selectedLine2D = null;
let selectedGroup2D = null;
let dragPoint2D = null;
let showCoordinateSystem2D = true;

let camera2D = {
    scale: 1,
    offsetX: 0,
    offsetY: 0
};

let isRightMouseDown2D = false;
let lastMouseX2D = 0;
let lastMouseY2D = 0;

// Установка размеров canvas
function resizeCanvas2D() {
    if (!canvas2D) {
        canvas2D = document.getElementById('drawingCanvas2D');
        ctx2D = canvas2D.getContext('2d');
        statusBar2D = document.getElementById('statusBar2D');
    }
    
    const container = canvas2D.parentElement;
    canvas2D.width = container.clientWidth - 30;
    canvas2D.height = 500;
    
    centerX2D = canvas2D.width / 2;
    centerY2D = canvas2D.height / 2;
    
    redrawCanvas2D();
}

// Преобразование экранных координат в системные (в клетках)
function systemToScreen2D(x, y) {
    return {
        x: x * GRID_SIZE_2D * camera2D.scale + centerX2D + camera2D.offsetX,
        y: centerY2D - y * GRID_SIZE_2D * camera2D.scale + camera2D.offsetY
    };
}

// Обновляем функцию преобразования экранных координат в системные с учетом камеры
function screenToSystem2D(x, y) {
    return {
        x: (x - centerX2D - camera2D.offsetX) / (GRID_SIZE_2D * camera2D.scale),
        y: (centerY2D - y - camera2D.offsetY) / (GRID_SIZE_2D * camera2D.scale)
    };
}

// Инициализация 2D редактора
function init2D() {
    console.log('Инициализация 2D редактора...');
    
    // Получаем элементы
    canvas2D = document.getElementById('drawingCanvas2D');
    ctx2D = canvas2D.getContext('2d');
    statusBar2D = document.getElementById('statusBar2D');
    
    if (!canvas2D || !ctx2D || !statusBar2D) {
        console.error('Не удалось найти элементы 2D редактора!');
        return;
    }
    
    resizeCanvas2D();
    window.addEventListener('resize', resizeCanvas2D);
    
    // Обработчики событий canvas
    canvas2D.addEventListener('mousedown', handleMouseDown2D);
    canvas2D.addEventListener('mousemove', handleMouseMove2D);
    canvas2D.addEventListener('mouseup', handleMouseUp2D);
    canvas2D.addEventListener('mouseleave', handleMouseUp2D);
    canvas2D.addEventListener('wheel', handleMouseWheel2D);
    canvas2D.addEventListener('contextmenu', (e) => e.preventDefault());
    
    // Обработчики кнопок режимов
    setup2DEventListeners();
    addResetCameraButton2D();
    
    // Добавляем управление файлами
    setupFileControls2D();
    
    // Первоначальная отрисовка
    redrawCanvas2D();
    updateStatusBar2D('2D редактор готов. Создавайте линии. ПКМ - перемещение, колесо - масштаб.');
    
    console.log('2D редактор инициализирован успешно');
}

function setup2DEventListeners() {
    // Обработчики кнопок режимов
    document.getElementById('createMode2D').addEventListener('click', () => setMode2D('create'));
    document.getElementById('editMode2D').addEventListener('click', () => setMode2D('edit'));
    document.getElementById('deleteMode2D').addEventListener('click', () => setMode2D('delete'));
    document.getElementById('groupMode2D').addEventListener('click', () => setMode2D('group'));
    document.getElementById('createLineManualMode2D').addEventListener('click', () => showCreateLineManualDialog2D());
    document.getElementById('coordSystemBtn2D').addEventListener('click', toggleCoordinateSystem2D);
    document.getElementById('ungroupBtn2D').addEventListener('click', ungroupSelected2D);
    document.getElementById('clearGroupsBtn2D').addEventListener('click', clearAllGroups2D);
    
    // Обработчики кнопок преобразований TSRM
    document.getElementById('translateBtn2D').addEventListener('click', showTranslateDialog2D);
    document.getElementById('scaleBtn2D').addEventListener('click', showScaleDialog2D);
    document.getElementById('rotateBtn2D').addEventListener('click', showRotateDialog2D);
    document.getElementById('mirrorBtn2D').addEventListener('click', showMirrorDialog2D);
    
    // Обработчики кнопок диалогов
    document.querySelectorAll('.apply-transform-2d').forEach(btn => {
        btn.addEventListener('click', applyTransformFromDialog2D);
    });
}

// Диалоговые окна преобразований 2D
function showTranslateDialog2D() {
    if (!checkGroupSelected2D()) return;
    hideAllDialogs2D();
    document.getElementById('translateDialog2D').style.display = 'block';
}

function showScaleDialog2D() {
    if (!checkGroupSelected2D()) return;
    hideAllDialogs2D();
    document.getElementById('scaleDialog2D').style.display = 'block';
}

function showRotateDialog2D() {
    if (!checkGroupSelected2D()) return;
    hideAllDialogs2D();
    document.getElementById('rotateDialog2D').style.display = 'block';
}

function showMirrorDialog2D() {
    if (!checkGroupSelected2D()) return;
    hideAllDialogs2D();
    document.getElementById('mirrorDialog2D').style.display = 'block';
}

function showCreateLineManualDialog2D() {
    hideAllDialogs2D();
    document.getElementById('createLineManualDialog2D').style.display = 'block';
}

function hideAllDialogs2D() {
    const dialogs = [
        'translateDialog2D', 'scaleDialog2D', 'rotateDialog2D', 
        'mirrorDialog2D', 'createLineManualDialog2D'
    ];
    dialogs.forEach(id => {
        const dialog = document.getElementById(id);
        if (dialog) dialog.style.display = 'none';
    });
}

function checkGroupSelected2D() {
    if (selectedGroup2D === null) {
        updateStatusBar2D('Сначала выберите группу для редактирования (режим группировки)');
        return false;
    }
    return true;
}

// Применение преобразований из диалогов 2D
function applyTransformFromDialog2D(e) {
    const dialog = e.target.closest('.dialog');
    const dialogId = dialog.id;
    
    let message = '';
    
    try {
        const group = groups2D[selectedGroup2D];
        if (!group) {
            updateStatusBar2D('Ошибка: группа не найдена');
            hideAllDialogs2D();
            return;
        }
        
        switch(dialogId) {
            case 'translateDialog2D':
                const dx = parseFloat(document.getElementById('translateX2D').value) || 0;
                const dy = parseFloat(document.getElementById('translateY2D').value) || 0;
                applyTranslate2D(group, dx, dy);
                message = `Применено перемещение: (${dx}, ${dy}) клеток`;
                break;
                
            case 'scaleDialog2D':
                const scaleX = parseFloat(document.getElementById('scaleX2D').value) || 1;
                const scaleY = parseFloat(document.getElementById('scaleY2D').value) || 1;
                applyScale2D(group, scaleX, scaleY);
                message = `Применено масштабирование: X=${scaleX}, Y=${scaleY}`;
                break;
                
            case 'rotateDialog2D':
                const angle = parseFloat(document.getElementById('rotateAngle2D').value) || 0;
                applyRotate2D(group, angle);
                message = `Применен поворот: ${angle}°`;
                break;
                
            case 'mirrorDialog2D':
                const axis = document.querySelector('input[name="mirrorAxis2D"]:checked').value;
                applyMirror2D(group, axis);
                message = `Применено зеркальное отражение: ${getMirrorAxisName2D(axis)}`;
                break;
                
            case 'createLineManualDialog2D':
                createLineFromDialog2D();
                return;
        }
        
        hideAllDialogs2D();
        redrawCanvas2D();
        updateStatusBar2D(message);
        
    } catch (error) {
        console.error('Ошибка при применении преобразования:', error);
        updateStatusBar2D('Ошибка при применении преобразования: ' + error.message);
    }
}

function getMirrorAxisName2D(axis) {
    const names = {
        'x': 'относительно оси Y',
        'y': 'относительно оси X',
        'xy': 'относительно начала координат'
    };
    return names[axis] || axis;
}

// Установка активного режима 2D
function setMode2D(mode) {
    currentMode2D = mode;
    
    // Обновление активной кнопки
    document.querySelectorAll('#editor2DContainer .mode-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.getElementById(mode + 'Mode2D').classList.add('active');
    
    // Сброс состояния
    isDrawing2D = false;
    currentLine2D = null;
    
    if (mode !== 'group') {
        selectedLine2D = null;
        dragPoint2D = null;
    }
    
    hideAllDialogs2D();
    updateStatusBar2D('Режим: ' + getModeName2D(mode));
    redrawCanvas2D();
}

function getModeName2D(mode) {
    const names = {
        'create': 'Создание линий',
        'edit': 'Редактирование', 
        'delete': 'Удаление',
        'group': 'Группировка'
    };
    return names[mode] || mode;
}

// Переключение системы координат 2D
function toggleCoordinateSystem2D() {
    showCoordinateSystem2D = !showCoordinateSystem2D;
    redrawCanvas2D();
    updateStatusBar2D(showCoordinateSystem2D ? 
        'Система координат включена' : 'Система координат выключена');
}

// Разгруппировка выбранной группы 2D
function ungroupSelected2D() {
    if (selectedGroup2D !== null) {
        const group = groups2D[selectedGroup2D];
        
        group.lines.forEach(line => {
            line.groupId = null;
        });
        
        groups2D.splice(selectedGroup2D, 1);
        selectedGroup2D = null;
        currentGroup2D = null;
        redrawCanvas2D();
        updateStatusBar2D('Группа разгруппирована');
    }
}

// Очистка всех групп 2D
function clearAllGroups2D() {
    lines2D.forEach(line => {
        line.groupId = null;
    });
    
    groups2D = [];
    selectedGroup2D = null;
    currentGroup2D = null;
    redrawCanvas2D();
    updateStatusBar2D('Все группы удалены');
}

// ПРЕОБРАЗОВАНИЯ TSRM для 2D
function applyTranslate2D(group, dx, dy) {
    group.lines.forEach(line => {
        line.x1 += dx;
        line.y1 += dy;
        line.x2 += dx;
        line.y2 += dy;
    });
}

function applyScale2D(group, scaleX, scaleY) {
    const center = { x: 0, y: 0 };
    
    group.lines.forEach(line => {
        // Преобразуем координаты относительно центра
        let x1 = line.x1 - center.x;
        let y1 = line.y1 - center.y;
        let x2 = line.x2 - center.x;
        let y2 = line.y2 - center.y;
        
        // Применяем масштабирование
        x1 *= scaleX; y1 *= scaleY;
        x2 *= scaleX; y2 *= scaleY;
        
        // Возвращаем координаты обратно
        line.x1 = x1 + center.x;
        line.y1 = y1 + center.y;
        line.x2 = x2 + center.x;
        line.y2 = y2 + center.y;
    });
}

function applyRotate2D(group, angleDegrees) {
    const center = { x: 0, y: 0 };
    const angle = angleDegrees * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    
    group.lines.forEach(line => {
        // Преобразуем координаты относительно центра
        let x1 = line.x1 - center.x;
        let y1 = line.y1 - center.y;
        let x2 = line.x2 - center.x;
        let y2 = line.y2 - center.y;
        
        // Применяем поворот
        let newX1 = x1 * cos - y1 * sin;
        let newY1 = x1 * sin + y1 * cos;
        let newX2 = x2 * cos - y2 * sin;
        let newY2 = x2 * sin + y2 * cos;
        
        // Возвращаем координаты обратно
        line.x1 = newX1 + center.x;
        line.y1 = newY1 + center.y;
        line.x2 = newX2 + center.x;
        line.y2 = newY2 + center.y;
    });
}

function applyMirror2D(group, axis) {
    const center = { x: 0, y: 0 };
    
    group.lines.forEach(line => {
        // Преобразуем координаты относительно центра
        let x1 = line.x1 - center.x;
        let y1 = line.y1 - center.y;
        let x2 = line.x2 - center.x;
        let y2 = line.y2 - center.y;
        
        if (axis === 'x') {
            // Отражение относительно оси Y
            x1 = -x1; x2 = -x2;
        } else if (axis === 'y') {
            // Отражение относительно оси X
            y1 = -y1; y2 = -y2;
        } else if (axis === 'xy') {
            // Отражение относительно начала координат
            x1 = -x1; y1 = -y1;
            x2 = -x2; y2 = -y2;
        }
        
        // Возвращаем координаты обратно
        line.x1 = x1 + center.x;
        line.y1 = y1 + center.y;
        line.x2 = x2 + center.x;
        line.y2 = y2 + center.y;
    });
}

// Функция создания линии через диалог
function createLineFromDialog2D() {
    const x1 = parseFloat(document.getElementById('lineX1_2D').value) || 0;
    const y1 = parseFloat(document.getElementById('lineY1_2D').value) || 0;
    const x2 = parseFloat(document.getElementById('lineX2_2D').value) || 0;
    const y2 = parseFloat(document.getElementById('lineY2_2D').value) || 0;
    
    const newLine = {
        id: Date.now(),
        x1: x1, y1: y1,
        x2: x2, y2: y2,
        groupId: null
    };
    lines2D.push(newLine);
    
    hideAllDialogs2D();
    updateStatusBar2D(`Линия создана от (${x1.toFixed(1)}, ${y1.toFixed(1)}) до (${x2.toFixed(1)}, ${y2.toFixed(1)})`);
    redrawCanvas2D();
}

function handleMouseWheel2D(e) {
    e.preventDefault();
    const zoomIntensity = 0.1;
    const delta = e.deltaY > 0 ? -zoomIntensity : zoomIntensity;
    
    // Сохраняем позицию мыши относительно системы координат до масштабирования
    const rect = canvas2D.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const systemCoordsBefore = screenToSystem2D(mouseX, mouseY);
    
    // Применяем масштабирование
    camera2D.scale *= (1 + delta);
    camera2D.scale = Math.max(0.1, Math.min(5, camera2D.scale));
    
    // Вычисляем позицию мыши после масштабирования
    const systemCoordsAfter = screenToSystem2D(mouseX, mouseY);
    
    // Корректируем смещение камеры для сохранения позиции под курсором
    const dx = (systemCoordsAfter.x - systemCoordsBefore.x) * GRID_SIZE_2D * camera2D.scale;
    const dy = (systemCoordsAfter.y - systemCoordsBefore.y) * GRID_SIZE_2D * camera2D.scale;
    
    camera2D.offsetX -= dx;
    camera2D.offsetY += dy;
    
    redrawCanvas2D();
    updateStatusBar2D(`Масштаб: ${(camera2D.scale * 100).toFixed(0)}%`);
}

// Обработка событий мыши в 2D
function handleMouseDown2D(e) {
    const rect = canvas2D.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    
    // Проверка на правую кнопку мыши для перемещения камеры
    if (e.button === 2) {
        isRightMouseDown2D = true;
        lastMouseX2D = screenX;
        lastMouseY2D = screenY;
        canvas2D.style.cursor = 'grabbing';
        return;
    }
    
    // Остальная логика для левой кнопки мыши (создание, редактирование и т.д.)
    if (e.button !== 0) return;
    
    const systemCoords = screenToSystem2D(screenX, screenY);
    const x = systemCoords.x;
    const y = systemCoords.y;
    
    // ... существующий код обработки левой кнопки мыши ...
    if (currentMode2D === 'create') {
        if (!isDrawing2D) {
            // Начало создания линии
            isDrawing2D = true;
            currentLine2D = {
                id: Date.now(),
                x1: x, y1: y,
                x2: x, y2: y,
                groupId: null
            };
            updateStatusBar2D(`Начальная точка: (${x.toFixed(1)}, ${y.toFixed(1)})`);
        } else {
            // Завершение создания линии
            currentLine2D.x2 = x;
            currentLine2D.y2 = y;
            lines2D.push(currentLine2D);
            isDrawing2D = false;
            currentLine2D = null;
            updateStatusBar2D(`Линия создана. Конечная точка: (${x.toFixed(1)}, ${y.toFixed(1)})`);
        }
        redrawCanvas2D();
    } 
    else if (currentMode2D === 'edit') {
        const result = findLineOrPoint2D(x, y);
        if (result) {
            selectedLine2D = result.line;
            dragPoint2D = result.point;
            
            if (selectedLine2D.groupId !== null) {
                selectedGroup2D = groups2D.findIndex(g => g.id === selectedLine2D.groupId);
                updateStatusBar2D(`Выбрана группа для редактирования. Точка: (${x.toFixed(1)}, ${y.toFixed(1)})`);
            } else {
                updateStatusBar2D(`Выбрана линия для редактирования. Точка: (${x.toFixed(1)}, ${y.toFixed(1)})`);
            }
        }
    }
    else if (currentMode2D === 'delete') {
        const line = findLine2D(x, y);
        if (line) {
            if (line.groupId !== null) {
                // Удаляем всю группу
                const groupIndex = groups2D.findIndex(g => g.id === line.groupId);
                if (groupIndex !== -1) {
                    // Удаляем все линии группы
                    lines2D = lines2D.filter(l => l.groupId !== line.groupId);
                    groups2D.splice(groupIndex, 1);
                    if (selectedGroup2D === groupIndex) selectedGroup2D = null;
                    updateStatusBar2D('Группа удалена');
                }
            } else {
                // Удаляем одиночную линию
                const index = lines2D.indexOf(line);
                if (index !== -1) {
                    lines2D.splice(index, 1);
                    updateStatusBar2D('Линия удалена');
                }
            }
            redrawCanvas2D();
        }
    }
    else if (currentMode2D === 'group') {
        const line = findLine2D(x, y);
        if (line) {
            if (currentGroup2D === null) {
                // Создаем новую группу
                currentGroup2D = { 
                    id: Date.now(), 
                    lines: [] 
                };
                groups2D.push(currentGroup2D);
                selectedGroup2D = groups2D.length - 1;
            }
            
            // Добавляем линию в группу, если её там еще нет
            if (!currentGroup2D.lines.includes(line)) {
                currentGroup2D.lines.push(line);
                line.groupId = currentGroup2D.id;
                
                updateStatusBar2D(`Линия добавлена в группу. Всего в группе: ${currentGroup2D.lines.length} линий`);
                redrawCanvas2D();
            }
        }
    }
}

function handleMouseMove2D(e) {
    const rect = canvas2D.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    
    // Обработка перемещения камеры при зажатой правой кнопке
    if (isRightMouseDown2D) {
        const deltaX = screenX - lastMouseX2D;
        const deltaY = screenY - lastMouseY2D;
        
        camera2D.offsetX += deltaX;
        camera2D.offsetY += deltaY;
        
        lastMouseX2D = screenX;
        lastMouseY2D = screenY;
        
        redrawCanvas2D();
        return;
    }
    
    const systemCoords = screenToSystem2D(screenX, screenY);
    const x = systemCoords.x;
    const y = systemCoords.y;
    
    updateCoordinatesStatus2D(x, y);
    
    if (currentMode2D === 'create' && isDrawing2D) {
        currentLine2D.x2 = x;
        currentLine2D.y2 = y;
        redrawCanvas2D();
    }
    else if (currentMode2D === 'edit' && selectedLine2D && dragPoint2D) {
        if (selectedLine2D.groupId !== null) {
            // Перемещаем всю группу
            const group = groups2D.find(g => g.id === selectedLine2D.groupId);
            if (group) {
                const dx = x - selectedLine2D.x1;
                const dy = y - selectedLine2D.y1;
                
                group.lines.forEach(line => {
                    line.x1 += dx;
                    line.y1 += dy;
                    line.x2 += dx;
                    line.y2 += dy;
                });
            }
        } else {
            // Редактируем одиночную линию
            if (dragPoint2D === 'start') {
                selectedLine2D.x1 = x;
                selectedLine2D.y1 = y;
            } else if (dragPoint2D === 'end') {
                selectedLine2D.x2 = x;
                selectedLine2D.y2 = y;
            } else if (dragPoint2D === 'line') {
                const dx = x - selectedLine2D.x1;
                const dy = y - selectedLine2D.y1;
                selectedLine2D.x1 = x;
                selectedLine2D.y1 = y;
                selectedLine2D.x2 += dx;
                selectedLine2D.y2 += dy;
            }
        }
        redrawCanvas2D();
    }
}

function handleMouseUp2D(e) {
    if (e.button === 2) {
        isRightMouseDown2D = false;
        canvas2D.style.cursor = 'default';
    }
    
    if (currentMode2D === 'edit') {
        selectedLine2D = null;
        dragPoint2D = null;
    }
}

function addResetCameraButton2D() {
    // Добавляем кнопку в HTML или создаем программно
    const resetBtn = document.getElementById('resetCamera2D');
    if (resetBtn) {
        resetBtn.addEventListener('click', resetCamera2D);
    }
}

function resetCamera2D() {
    camera2D.scale = 1;
    camera2D.offsetX = 0;
    camera2D.offsetY = 0;
    redrawCanvas2D();
    updateStatusBar2D('Камера сброшена');
}

// Поиск линий в 2D
function findLine2D(x, y) {
    for (let i = lines2D.length - 1; i >= 0; i--) {
        const line = lines2D[i];
        if (isPointNearLine2D(x, y, line.x1, line.y1, line.x2, line.y2)) {
            return line;
        }
    }
    return null;
}

function findLineOrPoint2D(x, y) {
    for (let i = lines2D.length - 1; i >= 0; i--) {
        const line = lines2D[i];
        if (isPointNearLine2D(x, y, line.x1, line.y1, line.x2, line.y2)) {
            const distToStart = distance2D(x, y, line.x1, line.y1);
            const distToEnd = distance2D(x, y, line.x2, line.y2);
            
            if (distToStart < 0.5) {
                return { line: line, point: 'start' };
            } else if (distToEnd < 0.5) {
                return { line: line, point: 'end' };
            } else {
                return { line: line, point: 'line' };
            }
        }
    }
    return null;
}

function isPointNearLine2D(px, py, x1, y1, x2, y2) {
    const lineLength = distance2D(x1, y1, x2, y2);
    const distanceToStart = distance2D(px, py, x1, y1);
    const distanceToEnd = distance2D(px, py, x2, y2);
    
    // Если точка близко к началу или концу линии
    if (distanceToStart < 0.5 || distanceToEnd < 0.5) {
        return true;
    }
    
    // Проверяем расстояние до линии
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;
    
    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;
    if (lenSq !== 0) param = dot / lenSq;
    
    let xx, yy;
    
    if (param < 0) {
        xx = x1;
        yy = y1;
    } else if (param > 1) {
        xx = x2;
        yy = y2;
    } else {
        xx = x1 + param * C;
        yy = y1 + param * D;
    }
    
    const dx = px - xx;
    const dy = py - yy;
    return Math.sqrt(dx * dx + dy * dy) < 0.5;
}

function distance2D(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

// Обновление статусной строки 2D
function updateCoordinatesStatus2D(x, y) {
    const line = findLine2D(x, y);
    if (line) {
        const A = line.y2 - line.y1;
        const B = line.x1 - line.x2;
        const C = line.x2 * line.y1 - line.x1 * line.y2;
        
        const divisor = Math.sqrt(A*A + B*B);
        const normalizedA = Math.round(A / divisor * 100) / 100;
        const normalizedB = Math.round(B / divisor * 100) / 100;
        const normalizedC = Math.round(C / divisor * 100) / 100;
        
        updateStatusBar2D(`Уравнение линии: ${normalizedA}x + ${normalizedB}y + ${normalizedC} = 0 | Координаты: (${x.toFixed(1)}, ${y.toFixed(1)})`);
    } else {
        updateStatusBar2D(`Координаты: (${x.toFixed(1)}, ${y.toFixed(1)})`);
    }
}

function updateStatusBar2D(text) {
    if (statusBar2D) {
        statusBar2D.textContent = text;
    }
}

// Перерисовка 2D сцены
function redrawCanvas2D() {
    if (!ctx2D) return;
    
    ctx2D.clearRect(0, 0, canvas2D.width, canvas2D.height);
    
    if (showCoordinateSystem2D) {
        drawCoordinateSystem2D();
    }
    
    // Рисуем линии
    lines2D.forEach(line => {
        drawLine2D(line);
    });
    
    // Рисуем текущую создаваемую линию
    if (currentMode2D === 'create' && isDrawing2D && currentLine2D) {
        drawLine2D(currentLine2D, true);
    }
    
    // Подсветка выбранной линии
    if (selectedLine2D) {
        highlightLine2D(selectedLine2D);
        
        // Подсветка всех линий группы
        if (selectedLine2D.groupId !== null) {
            const group = groups2D.find(g => g.id === selectedLine2D.groupId);
            if (group) {
                group.lines.forEach(line => {
                    if (line !== selectedLine2D) {
                        highlightLine2D(line, '#ffa500');
                    }
                });
            }
        }
    }
    
    // Отображение информации о состоянии
    drawStatusInfo2D();
}



// Рисование линии в 2D
function drawLine2D(line, isCurrent = false) {
    const start = systemToScreen2D(line.x1, line.y1);
    const end = systemToScreen2D(line.x2, line.y2);
    
    ctx2D.beginPath();
    ctx2D.moveTo(start.x, start.y);
    ctx2D.lineTo(end.x, end.y);
    
    if (line.groupId !== null) {
        ctx2D.strokeStyle = isCurrent ? '#ff9900' : '#ff6600';
        ctx2D.lineWidth = 3;
    } else {
        ctx2D.strokeStyle = isCurrent ? '#00ff00' : '#ffffff';
        ctx2D.lineWidth = 2;
    }
    
    ctx2D.stroke();
    
    // Рисуем точки редактирования для одиночных линий
    if ((currentMode2D === 'edit' || isCurrent) && line.groupId === null) {
        drawPoint2D(start.x, start.y, '#ff0000');
        drawPoint2D(end.x, end.y, '#ff0000');
    }
}

function drawPoint2D(x, y, color) {
    ctx2D.beginPath();
    ctx2D.arc(x, y, 5, 0, Math.PI * 2);
    ctx2D.fillStyle = color;
    ctx2D.fill();
}

function highlightLine2D(line, color = '#ffff00') {
    const start = systemToScreen2D(line.x1, line.y1);
    const end = systemToScreen2D(line.x2, line.y2);
    
    ctx2D.beginPath();
    ctx2D.moveTo(start.x, start.y);
    ctx2D.lineTo(end.x, end.y);
    ctx2D.strokeStyle = color;
    ctx2D.lineWidth = 4;
    ctx2D.stroke();
    
    // Рисуем точки только для одиночных линий
    if (line.groupId === null) {
        drawPoint2D(start.x, start.y, color);
        drawPoint2D(end.x, end.y, color);
    }
}

// Рисование системы координат 2D
function drawCoordinateSystem2D() {
    const gridStep = GRID_SIZE_2D * camera2D.scale;
    const startX = (centerX2D + camera2D.offsetX) % gridStep;
    const startY = (centerY2D + camera2D.offsetY) % gridStep;
    
    // Сетка
    ctx2D.strokeStyle = 'rgba(100, 100, 255, 0.2)';
    ctx2D.lineWidth = 1;
    
    // Вертикальные линии сетки
    for (let x = startX; x < canvas2D.width; x += gridStep) {
        ctx2D.beginPath();
        ctx2D.moveTo(x, 0);
        ctx2D.lineTo(x, canvas2D.height);
        ctx2D.stroke();
        
        // Подписи координат
        if (x !== centerX2D + camera2D.offsetX) {
            const coordX = Math.round((x - centerX2D - camera2D.offsetX) / gridStep);
            ctx2D.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx2D.font = '12px Arial';
            ctx2D.fillText(coordX, x - 5, centerY2D + camera2D.offsetY + 15);
        }
    }
    
    // Горизонтальные линии сетки
    for (let y = startY; y < canvas2D.height; y += gridStep) {
        ctx2D.beginPath();
        ctx2D.moveTo(0, y);
        ctx2D.lineTo(canvas2D.width, y);
        ctx2D.stroke();
        
        // Подписи координат
        if (y !== centerY2D + camera2D.offsetY) {
            const coordY = Math.round((centerY2D + camera2D.offsetY - y) / gridStep);
            ctx2D.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx2D.font = '12px Arial';
            ctx2D.fillText(coordY, centerX2D + camera2D.offsetX + 5, y + 5);
        }
    }
    
    // Оси координат
    ctx2D.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx2D.lineWidth = 2;
    
    // Ось X
    const originY = centerY2D + camera2D.offsetY;
    ctx2D.beginPath();
    ctx2D.moveTo(0, originY);
    ctx2D.lineTo(canvas2D.width, originY);
    ctx2D.stroke();
    
    // Ось Y
    const originX = centerX2D + camera2D.offsetX;
    ctx2D.beginPath();
    ctx2D.moveTo(originX, 0);
    ctx2D.lineTo(originX, canvas2D.height);
    ctx2D.stroke();
    
    // Стрелки и подписи
    ctx2D.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx2D.font = '14px Arial';
    
    // Стрелка оси X
    ctx2D.beginPath();
    ctx2D.moveTo(canvas2D.width - 10, originY - 5);
    ctx2D.lineTo(canvas2D.width, originY);
    ctx2D.lineTo(canvas2D.width - 10, originY + 5);
    ctx2D.fill();
    ctx2D.fillText('X', canvas2D.width - 20, originY - 10);
    
    // Стрелка оси Y
    ctx2D.beginPath();
    ctx2D.moveTo(originX - 5, 10);
    ctx2D.lineTo(originX, 0);
    ctx2D.lineTo(originX + 5, 10);
    ctx2D.fill();
    ctx2D.fillText('Y', originX + 10, 20);
    
    // Центр координат (0,0)
    ctx2D.fillText('O (0,0)', originX + 8, originY + 20);
}

// Обновляем функцию отрисовки статусной информации
function drawStatusInfo2D() {
    ctx2D.fillStyle = '#ffff00';
    ctx2D.font = '12px Arial';
    ctx2D.fillText(`Режим: ${getModeName2D(currentMode2D)}`, 10, 20);
    
    if (selectedGroup2D !== null) {
        const group = groups2D[selectedGroup2D];
        if (group) {
            ctx2D.fillText(`Выбрана группа: ${group.lines.length} линий`, 10, 40);
        }
    }
    
    ctx2D.fillText(`Всего линий: ${lines2D.length}`, 10, 60);
    ctx2D.fillText(`Всего групп: ${groups2D.length}`, 10, 80);
    ctx2D.fillText(`Масштаб: ${(camera2D.scale * 100).toFixed(0)}%`, 10, 100);
}
// Функции сохранения и загрузки для 2D редактора

function saveScene2D() {
    const sceneData = {
        lines: lines2D,
        groups: groups2D,
        camera: camera2D,
        version: '1.0',
        timestamp: new Date().toISOString()
    };
    
    const dataStr = JSON.stringify(sceneData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `scene_2d_${new Date().toISOString().slice(0,10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    updateStatusBar2D(`Сцена сохранена в файл: ${exportFileDefaultName}`);
}

function loadScene2D(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const sceneData = JSON.parse(e.target.result);
            
            // Проверяем версию
            if (!sceneData.version || sceneData.version !== '1.0') {
                updateStatusBar2D('Ошибка: Неподдерживаемый формат файла');
                return;
            }
            
            // Очищаем текущую сцену
            lines2D = [];
            groups2D = [];
            selectedLine2D = null;
            selectedGroup2D = null;
            currentGroup2D = null;
            
            // Загружаем линии
            if (sceneData.lines && Array.isArray(sceneData.lines)) {
                lines2D = sceneData.lines;
            }
            
            // Загружаем группы
            if (sceneData.groups && Array.isArray(sceneData.groups)) {
                groups2D = sceneData.groups;
                
                // Восстанавливаем связи линий с группами
                groups2D.forEach(group => {
                    group.lines = group.lines.map(lineData => {
                        // Находим соответствующую линию в массиве lines2D
                        const line = lines2D.find(l => l.id === lineData.id);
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
                camera2D = sceneData.camera;
            }
            
            // Сбрасываем состояние редактора
            isDrawing2D = false;
            currentLine2D = null;
            dragPoint2D = null;
            
            redrawCanvas2D();
            updateStatusBar2D(`Сцена загружена. Линий: ${lines2D.length}, Групп: ${groups2D.length}`);
            
        } catch (error) {
            console.error('Ошибка загрузки сцены:', error);
            updateStatusBar2D('Ошибка при загрузке файла: ' + error.message);
        }
    };
    
    reader.readAsText(file);
}

function setupFileControls2D() {
    // Создаем контейнер для кнопок управления файлами
    const toolbar = document.querySelector('#editor2DContainer .toolbar');
    if (!toolbar) return;
    
    // Проверяем, есть ли уже кнопки
    if (document.getElementById('fileControls2D')) {
        return;
    }
    
    const fileControlsHTML = `
        <div id="fileControls2D">
            <h2>Управление файлами</h2>
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <button class="mode-btn" id="saveSceneBtn2D" style="background: linear-gradient(to right, #00b09b, #96c93d);">
                    <i class="fas fa-save"></i> Сохранить сцену
                </button>
                <label class="mode-btn" for="loadSceneInput2D" style="background: linear-gradient(to right, #667eea, #764ba2); cursor: pointer; text-align: center;">
                    <i class="fas fa-folder-open"></i> Загрузить сцену
                    <input type="file" id="loadSceneInput2D" accept=".json" style="display: none;">
                </label>
                <button class="mode-btn" id="clearSceneBtn2D" style="background: linear-gradient(to right, #ff416c, #ff4b2b);">
                    <i class="fas fa-trash"></i> Очистить сцену
                </button>
            </div>
        </div>
    `;
    
    // Вставляем после transform-controls или в конец тулбара
    const transformControls = toolbar.querySelector('.transform-controls');
    if (transformControls) {
        transformControls.insertAdjacentHTML('afterend', fileControlsHTML);
    } else {
        toolbar.insertAdjacentHTML('beforeend', fileControlsHTML);
    }
    
    // Добавляем обработчики событий
    document.getElementById('saveSceneBtn2D').addEventListener('click', saveScene2D);
    
    const loadInput = document.getElementById('loadSceneInput2D');
    loadInput.addEventListener('change', loadScene2D);
    
    document.getElementById('clearSceneBtn2D').addEventListener('click', clearScene2D);
}

function clearScene2D() {
    if (confirm('Вы уверены, что хотите очистить всю сцену? Все несохраненные изменения будут потеряны.')) {
        lines2D = [];
        groups2D = [];
        selectedLine2D = null;
        selectedGroup2D = null;
        currentGroup2D = null;
        isDrawing2D = false;
        currentLine2D = null;
        dragPoint2D = null;
        
        // Сбрасываем камеру
        camera2D = {
            scale: 1,
            offsetX: 0,
            offsetY: 0
        };
        
        redrawCanvas2D();
        updateStatusBar2D('Сцена очищена');
    }
}
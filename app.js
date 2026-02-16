// Управление переключением между 2D и 3D редакторами
class App {
    constructor() {
        this.currentEditor = '2D';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.showEditor('2D');
        
        // Инициализация редакторов
        if (typeof init2D === 'function') init2D();
        if (typeof init3D === 'function') init3D();
    }

    setupEventListeners() {
        // Переключение редакторов
        document.getElementById('editor2D').addEventListener('click', () => this.showEditor('2D'));
        document.getElementById('editor3D').addEventListener('click', () => this.showEditor('3D'));

        // Закрытие диалогов
        document.querySelectorAll('.cancel-transform').forEach(btn => {
            btn.addEventListener('click', () => this.hideAllDialogs());
        });

        // Закрытие диалогов при клике вне их
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('dialog')) {
                e.target.style.display = 'none';
            }
        });
    }

    showEditor(editorType) {
        // Скрыть все редакторы
        document.querySelectorAll('.editor-container').forEach(container => {
            container.classList.remove('active');
        });

        // Скрыть все диалоги
        this.hideAllDialogs();

        // Показать выбранный редактор
        document.getElementById(`editor${editorType}Container`).classList.add('active');

        // Обновить кнопки переключения
        document.querySelectorAll('.editor-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.getElementById(`editor${editorType}`).classList.add('active');

        this.currentEditor = editorType;

        // Обновить размеры canvas при переключении
        setTimeout(() => {
            if (editorType === '2D' && typeof resizeCanvas2D === 'function') {
                resizeCanvas2D();
            } else if (editorType === '3D' && typeof resizeCanvas3D === 'function') {
                resizeCanvas3D();
            }
        }, 100);
    }

    hideAllDialogs() {
        document.querySelectorAll('.dialog').forEach(dialog => {
            dialog.style.display = 'none';
        });
    }

    getCurrentEditor() {
        return this.currentEditor;
    }
}

// Инициализация приложения
let app;

document.addEventListener('DOMContentLoaded', function() {
    app = new App();
});
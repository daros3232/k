/**
 * Neon Connect - Game Logic
 */

class Game {
    constructor() {
        this.boardSize = 6;
        this.colors = [
            '#00f2ff', // blue
            '#ff007a', // pink
            '#bc13fe', // purple
            '#39ff14', // green
            '#f8ff00'  // yellow
        ];

        this.score = 0;
        this.level = 1;
        this.grid = [];
        this.isDragging = false;
        this.currentConnection = [];

        this.init();
    }

    init() {
        this.gameBoard = document.getElementById('game-board');
        this.canvas = document.getElementById('connection-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.scoreDisplay = document.getElementById('score-value');
        this.levelDisplay = document.getElementById('level-value');
        this.restartBtn = document.getElementById('restart-btn');

        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        this.restartBtn.addEventListener('click', () => this.resetGame());

        this.createGrid();
        this.setupEventListeners();
        this.render();
    }

    resizeCanvas() {
        const boardRect = this.gameBoard.getBoundingClientRect();
        this.canvas.width = boardRect.width;
        this.canvas.height = boardRect.height;
    }

    createGrid() {
        this.gameBoard.innerHTML = '';
        this.gameBoard.appendChild(this.canvas); // Preserve canvas
        this.grid = [];

        for (let r = 0; r < this.boardSize; r++) {
            this.grid[r] = [];
            for (let c = 0; c < this.boardSize; c++) {
                const colorIndex = Math.floor(Math.random() * this.colors.length);
                const node = {
                    r, c,
                    color: this.colors[colorIndex],
                    id: `node-${r}-${c}`,
                    element: null
                };

                const nodeEl = document.createElement('div');
                nodeEl.className = 'node';
                nodeEl.style.color = node.color;
                nodeEl.dataset.r = r;
                nodeEl.dataset.c = c;

                this.gameBoard.appendChild(nodeEl);
                node.element = nodeEl;
                this.grid[r][c] = node;
            }
        }
        this.syncNodePositions();
    }

    setupEventListeners() {
        const handleStart = (e) => {
            const target = e.target.closest('.node');
            if (target) {
                this.isDragging = true;
                this.startConnection(target);
            }
        };

        const handleMove = (e) => {
            if (!this.isDragging) return;

            const point = e.touches ? e.touches[0] : e;
            const target = document.elementFromPoint(point.clientX, point.clientY)?.closest('.node');

            if (target) {
                this.addToConnection(target);
            }
            this.drawConnection();
        };

        const handleEnd = () => {
            if (this.isDragging) {
                this.finishConnection();
            }
            this.isDragging = false;
        };

        this.gameBoard.addEventListener('mousedown', handleStart);
        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleEnd);

        this.gameBoard.addEventListener('touchstart', handleStart, { passive: false });
        window.addEventListener('touchmove', (e) => {
            if (this.isDragging) e.preventDefault();
            handleMove(e);
        }, { passive: false });
        window.addEventListener('touchend', handleEnd);
    }

    startConnection(nodeEl) {
        const r = parseInt(nodeEl.dataset.r);
        const c = parseInt(nodeEl.dataset.c);
        const node = this.grid[r][c];

        this.currentConnection = [node];
        node.element.classList.add('active');
    }

    addToConnection(nodeEl) {
        const r = parseInt(nodeEl.dataset.r);
        const c = parseInt(nodeEl.dataset.c);
        const node = this.grid[r][c];
        const lastNode = this.currentConnection[this.currentConnection.length - 1];

        // Conditions for adding:
        // 1. Same color
        // 2. Not already in connection (unless it's the second to last, for undo)
        // 3. Adjacent (horizontal, vertical, or diagonal)

        if (node.color !== lastNode.color) return;

        const isAlreadyIn = this.currentConnection.indexOf(node);
        if (isAlreadyIn !== -1) {
            // If dragging back to the previous node, undo the last step
            if (isAlreadyIn === this.currentConnection.length - 2) {
                const removed = this.currentConnection.pop();
                removed.element.classList.remove('active');
            }
            return;
        }

        const dr = Math.abs(node.r - lastNode.r);
        const dc = Math.abs(node.c - lastNode.c);

        if (dr <= 1 && dc <= 1) {
            this.currentConnection.push(node);
            node.element.classList.add('active');
        }
    }

    finishConnection() {
        if (this.currentConnection.length >= 3) {
            this.processValidConnection();
        } else {
            // Cancel connection
            this.currentConnection.forEach(node => {
                node.element.classList.remove('active');
            });
        }

        this.currentConnection = [];
        this.clearCanvas();
    }

    processValidConnection() {
        // Update Score
        const points = this.currentConnection.length * 10;
        this.updateScore(points);

        // Mark nodes as null to be cleared
        this.currentConnection.forEach(node => {
            node.element.classList.add('clearing');
            setTimeout(() => {
                node.element.style.opacity = '0';
                node.element.style.transform = 'scale(0)';
            }, 0);
            this.grid[node.r][node.c] = null;
        });

        // Delay for animation before gravity kicks in
        setTimeout(() => {
            this.handleGravity();
        }, 300);
    }

    handleGravity() {
        let maxDelay = 0;

        // For each column, shift nodes down
        for (let c = 0; c < this.boardSize; c++) {
            let emptySpots = 0;
            for (let r = this.boardSize - 1; r >= 0; r--) {
                if (this.grid[r][c] === null) {
                    emptySpots++;
                } else if (emptySpots > 0) {
                    // Move node down
                    const node = this.grid[r][c];
                    this.grid[r + emptySpots][c] = node;
                    this.grid[r][c] = null;

                    // Update node metadata
                    node.r = r + emptySpots;

                    // Animate change
                    const delay = (this.boardSize - r) * 50;
                    maxDelay = Math.max(maxDelay, delay);

                    setTimeout(() => {
                        this.updateElementPosition(node);
                    }, delay);
                }
            }
        }

        setTimeout(() => {
            this.refillGrid();
        }, maxDelay + 200);
    }

    refillGrid() {
        let maxDelay = 0;

        for (let c = 0; c < this.boardSize; c++) {
            let emptyCount = 0;
            for (let r = 0; r < this.boardSize; r++) {
                if (this.grid[r][c] === null) {
                    emptyCount++;
                }
            }

            for (let r = 0; r < this.boardSize; r++) {
                if (this.grid[r][c] === null) {
                    const colorIndex = Math.floor(Math.random() * this.colors.length);
                    const newNode = {
                        r, c,
                        color: this.colors[colorIndex],
                        id: `node-${Date.now()}-${r}-${c}`,
                        element: null
                    };

                    const nodeEl = document.createElement('div');
                    nodeEl.className = 'node';
                    nodeEl.style.color = newNode.color;
                    nodeEl.dataset.r = r;
                    nodeEl.dataset.c = c;

                    // Start from above the board
                    const finalTop = (r * (100 / this.boardSize)) + '%';
                    const startTop = '-100%';
                    nodeEl.style.top = startTop;
                    nodeEl.style.opacity = '0';

                    this.gameBoard.appendChild(nodeEl);
                    newNode.element = nodeEl;
                    this.grid[r][c] = newNode;

                    const delay = (emptyCount - r) * 100;
                    maxDelay = Math.max(maxDelay, delay);

                    setTimeout(() => {
                        nodeEl.style.opacity = '1';
                        this.updateElementPosition(newNode);
                    }, delay);
                }
            }
        }

        // Clean up DOM - remove the 'clearing' nodes that were set to opacity 0
        setTimeout(() => {
            const disappearingNodes = document.querySelectorAll('.node[style*="opacity: 0"]');
            disappearingNodes.forEach(n => n.remove());
        }, maxDelay + 500);
    }

    updateElementPosition(node) {
        node.element.dataset.r = node.r;
        node.element.dataset.c = node.c;
        // In a grid layout, we might need to adjust how we handle "falling" 
        // using CSS transitions on transform or top/left.
        // For now, let's update the grid placement via order or re-appending.
        // Actually, let's switch to absolute positioning for smoother animations.
        this.syncNodePositions();
    }

    syncNodePositions() {
        for (let r = 0; r < this.boardSize; r++) {
            for (let c = 0; c < this.boardSize; c++) {
                const node = this.grid[r][c];
                if (node && node.element) {
                    const size = 100 / this.boardSize;
                    node.element.style.position = 'absolute';
                    node.element.style.width = `calc(${size}% - 10px)`;
                    node.element.style.height = `calc(${size}% - 10px)`;
                    node.element.style.left = `calc(${c * size}% + 5px)`;
                    node.element.style.top = `calc(${r * size}% + 5px)`;
                    node.element.style.margin = '0';
                }
            }
        }
    }

    drawConnection() {
        this.clearCanvas();
        if (this.currentConnection.length === 0) return;

        this.ctx.beginPath();
        this.ctx.strokeStyle = this.currentConnection[0].color;
        this.ctx.lineWidth = 8;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = this.currentConnection[0].color;

        this.currentConnection.forEach((node, index) => {
            const rect = node.element.getBoundingClientRect();
            const boardRect = this.gameBoard.getBoundingClientRect();

            const x = rect.left - boardRect.left + rect.width / 2;
            const y = rect.top - boardRect.top + rect.height / 2;

            if (index === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        });

        this.ctx.stroke();
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    updateScore(points) {
        this.score += points;
        this.scoreDisplay.textContent = this.score.toString().padStart(5, '0');

        if (this.score > this.level * 1000) {
            this.level++;
            this.levelDisplay.textContent = this.level;
        }
    }

    resetGame() {
        this.score = 0;
        this.level = 1;
        this.scoreDisplay.textContent = '00000';
        this.levelDisplay.textContent = '1';
        this.createGrid();
    }

    render() {
        // Future animation loop if needed
    }
}

// Start the game when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
});

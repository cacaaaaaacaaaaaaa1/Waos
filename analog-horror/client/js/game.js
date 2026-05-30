// Game client for Analog Horror Survival
class AnalogHorrorGame {
    constructor() {
        this.socket = null;
        this.playerId = null;
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.camera = { x: 0, y: 0, z: 0 };
        this.players = {};
        this.entities = [];
        this.items = [];
        this.inventory = {};
        this.health = 100;
        this.hunger = 100;
        this.day = 1;
        this.phase = 'survival';
        this.isHidden = false;
        this.isCraftingOpen = false;
        this.keys = {};
        this.mouseX = 0;
        this.mouseY = 0;
        
        this.setupCanvas();
        this.setupInputs();
        this.setupSocket();
        this.setupRecipes();
        
        this.lastTime = 0;
        this.gameStarted = false;
        
        // Start render loop
        requestAnimationFrame((t) => this.render(t));
    }
    
    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }
    
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    setupInputs() {
        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            
            if (e.key === 'Escape' && this.isCraftingOpen) {
                this.toggleCrafting();
            }
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });
        
        // Mouse controls
        document.addEventListener('mousemove', (e) => {
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
        });
        
        // Start button
        document.getElementById('startBtn').addEventListener('click', () => {
            document.getElementById('startScreen').style.display = 'none';
            document.getElementById('hud').style.display = 'block';
            document.getElementById('inventory').style.display = 'block';
            document.getElementById('actions').style.display = 'block';
            document.getElementById('chat').style.display = 'block';
            this.gameStarted = true;
            this.connectToServer();
        });
        
        // Mobile joystick
        this.setupJoystick();
    }
    
    setupJoystick() {
        const joystick = document.getElementById('joystick');
        const knob = document.getElementById('joystickKnob');
        let startX, startY;
        let isDragging = false;
        
        joystick.addEventListener('touchstart', (e) => {
            isDragging = true;
            const rect = joystick.getBoundingClientRect();
            startX = rect.left + rect.width / 2;
            startY = rect.top + rect.height / 2;
        });
        
        joystick.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            e.preventDefault();
            
            const touch = e.touches[0];
            const dx = touch.clientX - startX;
            const dy = touch.clientY - startY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const maxDistance = 30;
            
            const clampedDistance = Math.min(distance, maxDistance);
            const angle = Math.atan2(dy, dx);
            
            const knobX = Math.cos(angle) * clampedDistance;
            const knobY = Math.sin(angle) * clampedDistance;
            
            knob.style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;
            
            // Send movement based on joystick
            if (this.socket && this.socket.connected) {
                const speed = 5;
                this.playerPosition.x += (dx / distance) * speed * (distance > 5 ? 1 : 0);
                this.playerPosition.z += (dy / distance) * speed * (distance > 5 ? 1 : 0);
                
                this.socket.emit('playerMove', {
                    x: this.playerPosition.x,
                    y: this.playerPosition.y,
                    z: this.playerPosition.z
                });
            }
        });
        
        joystick.addEventListener('touchend', () => {
            isDragging = false;
            knob.style.transform = 'translate(-50%, -50%)';
        });
    }
    
    setupSocket() {
        // Socket will be initialized when game starts
    }
    
    connectToServer() {
        this.socket = io();
        
        this.socket.on('connect', () => {
            console.log('Connected to server');
        });
        
        this.socket.on('gameInit', (data) => {
            this.playerId = data.playerId;
            this.playerPosition = { x: 0, y: 0, z: 0 };
            this.updateGameState(data.gameState);
        });
        
        this.socket.on('gameStateUpdate', (gameState) => {
            this.updateGameState(gameState);
        });
        
        this.socket.on('playerMoved', (data) => {
            if (this.players[data.playerId]) {
                this.players[data.playerId].x = data.position.x;
                this.players[data.playerId].y = data.position.y;
                this.players[data.playerId].z = data.position.z;
            }
        });
        
        this.socket.on('actionResult', (data) => {
            if (data.action === 'chopTree') {
                this.showNotification('¡Árbol talado! +2 Madera');
            } else if (data.action === 'hunt') {
                this.showNotification('¡Caza exitosa! +2 Carne, +1 Piel');
            } else if (data.action === 'craft') {
                this.showNotification(`¡Crafteado! ${data.result}`);
            }
        });
        
        this.socket.on('inventoryUpdate', (data) => {
            this.inventory = data.inventory;
            this.updateInventoryUI();
        });
        
        this.socket.on('entitySpawned', (data) => {
            this.entities.push(data.entity);
        });
        
        this.socket.on('entityRemoved', (data) => {
            this.entities = this.entities.filter(e => e.id !== data.entityId);
        });
        
        this.socket.on('anomalySound', (data) => {
            if (data.playerId === this.playerId) {
                this.playAnomalySound(data.position);
            }
        });
        
        this.socket.on('anomalyVisibility', (data) => {
            this.anomalyVisible = data.visible;
        });
        
        this.socket.on('gamePhaseChange', (data) => {
            this.phase = data.phase;
            this.showNotification(`FASE: ${data.phase.toUpperCase()}`);
            this.updateHUD();
        });
        
        this.socket.on('chatMessage', (data) => {
            this.addChatMessage(data.playerId, data.message);
        });
        
        this.socket.on('playerDisconnected', (data) => {
            delete this.players[data.playerId];
        });
    }
    
    updateGameState(gameState) {
        this.players = {};
        gameState.players.forEach(p => {
            this.players[p.id] = p;
        });
        
        this.entities = gameState.entities;
        this.items = gameState.items;
        this.day = gameState.day;
        this.phase = gameState.phase;
        
        this.updateHUD();
    }
    
    setupRecipes() {
        this.recipes = {
            molotov: { ingredients: { bottle: 1, cloth: 1, alcohol: 1 }, result: 'molotov' },
            bandage: { ingredients: { cloth: 2, alcohol: 1 }, result: 'bandage' },
            shelter: { ingredients: { wood: 10, hide: 2 }, result: 'shelter' }
        };
    }
    
    sendAction(action, data = {}) {
        if (this.socket && this.socket.connected) {
            this.socket.emit('playerAction', { action, ...data });
        }
    }
    
    toggleCrafting() {
        this.isCraftingOpen = !this.isCraftingOpen;
        const craftingDiv = document.getElementById('crafting');
        craftingDiv.style.display = this.isCraftingOpen ? 'block' : 'none';
        
        if (this.isCraftingOpen) {
            this.renderRecipes();
        }
    }
    
    toggleHide() {
        this.isHidden = !this.isHidden;
        this.sendAction('hide', { hidden: this.isHidden });
        this.showNotification(this.isHidden ? '¡Escondido!' : '¡Expuesto!');
    }
    
    craft(recipeName) {
        const recipe = this.recipes[recipeName];
        if (recipe) {
            this.sendAction('craft', { recipe: recipeName });
        }
    }
    
    renderRecipes() {
        const recipeList = document.getElementById('recipeList');
        recipeList.innerHTML = '';
        
        for (const [name, recipe] of Object.entries(this.recipes)) {
            const div = document.createElement('div');
            div.className = 'recipe';
            div.onclick = () => this.craft(name);
            
            const ingredients = Object.entries(recipe.ingredients)
                .map(([item, amount]) => `${item}: ${amount}`)
                .join(', ');
            
            div.innerHTML = `
                <strong>${name.toUpperCase()}</strong>
                <div class="recipe-ingredients">${ingredients}</div>
            `;
            
            recipeList.appendChild(div);
        }
    }
    
    handleChat(event) {
        if (event.key === 'Enter' && this.socket && this.socket.connected) {
            const input = document.getElementById('chatInput');
            const message = input.value.trim();
            if (message) {
                this.socket.emit('chatMessage', { message });
                input.value = '';
            }
        }
    }
    
    addChatMessage(playerId, message) {
        const chatMessages = document.getElementById('chatMessages');
        const div = document.createElement('div');
        div.className = 'chat-message';
        div.textContent = `[${playerId.substr(0, 4)}]: ${message}`;
        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    showNotification(text) {
        const notification = document.getElementById('notifications');
        notification.textContent = text;
        notification.style.opacity = 1;
        
        setTimeout(() => {
            notification.style.opacity = 0;
        }, 2000);
    }
    
    playAnomalySound(position) {
        // In a full implementation, this would play 3D audio
        this.showNotification('¡Sonido extraño detrás de ti!');
    }
    
    updateInventoryUI() {
        const inventoryList = document.getElementById('inventoryList');
        inventoryList.innerHTML = '';
        
        for (const [item, count] of Object.entries(this.inventory)) {
            const div = document.createElement('div');
            div.className = 'item';
            div.innerHTML = `<span>${item.toUpperCase()}</span><span>x${count}</span>`;
            
            // Make items clickable to use them
            div.onclick = () => {
                this.sendAction('useItem', { item });
            };
            
            inventoryList.appendChild(div);
        }
    }
    
    updateHUD() {
        document.getElementById('healthBar').style.width = `${this.health}%`;
        document.getElementById('hungerBar').style.width = `${this.hunger}%`;
        document.getElementById('dayDisplay').textContent = this.day;
        document.getElementById('phaseDisplay').textContent = 
            this.phase === 'survival' ? 'SUPERVIVENCIA' : 
            this.phase === 'finalNight' ? 'NOCHE FINAL' : 'RESCATE';
    }
    
    render(time) {
        const deltaTime = time - this.lastTime;
        this.lastTime = time;
        
        // Clear canvas
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        if (!this.gameStarted) {
            requestAnimationFrame((t) => this.render(t));
            return;
        }
        
        // Update player position based on keyboard input
        this.handleMovement(deltaTime);
        
        // Render 3D scene (simplified low-poly style)
        this.renderScene();
        
        // Render UI overlays
        this.renderOverlays();
        
        requestAnimationFrame((t) => this.render(t));
    }
    
    handleMovement(deltaTime) {
        if (!this.playerPosition) return;
        
        const speed = 0.1;
        let moved = false;
        
        if (this.keys['w'] || this.keys['arrowup']) {
            this.playerPosition.z -= speed;
            moved = true;
        }
        if (this.keys['s'] || this.keys['arrowdown']) {
            this.playerPosition.z += speed;
            moved = true;
        }
        if (this.keys['a'] || this.keys['arrowleft']) {
            this.playerPosition.x -= speed;
            moved = true;
        }
        if (this.keys['d'] || this.keys['arrowright']) {
            this.playerPosition.x += speed;
            moved = true;
        }
        
        if (moved && this.socket && this.socket.connected) {
            this.socket.emit('playerMove', {
                x: this.playerPosition.x,
                y: this.playerPosition.y || 0,
                z: this.playerPosition.z
            });
        }
    }
    
    renderScene() {
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height / 2;
        
        // Sky gradient (dark, eerie)
        const skyGradient = this.ctx.createLinearGradient(0, 0, 0, cy);
        skyGradient.addColorStop(0, '#001100');
        skyGradient.addColorStop(1, '#003300');
        this.ctx.fillStyle = skyGradient;
        this.ctx.fillRect(0, 0, this.canvas.width, cy);
        
        // Ground
        const groundGradient = this.ctx.createLinearGradient(0, cy, 0, this.canvas.height);
        groundGradient.addColorStop(0, '#0a2a0a');
        groundGradient.addColorStop(1, '#051505');
        this.ctx.fillStyle = groundGradient;
        this.ctx.fillRect(0, cy, this.canvas.width, this.canvas.height);
        
        // Draw trees (low-poly style)
        this.renderTrees(cx, cy);
        
        // Draw entities (deer, etc.)
        this.renderEntities(cx, cy);
        
        // Draw other players
        this.renderPlayers(cx, cy);
        
        // Draw items
        this.renderItems(cx, cy);
        
        // Anomaly effect (if visible or nearby)
        if (this.anomalyVisible || (this.phase === 'finalNight' && Math.random() < 0.1)) {
            this.renderAnomaly(cx, cy);
        }
    }
    
    renderTrees(cx, cy) {
        // Simple low-poly trees
        const treePositions = [
            { x: -200, z: 100 }, { x: 200, z: 150 }, { x: -150, z: 300 },
            { x: 300, z: 250 }, { x: -300, z: 400 }, { x: 100, z: 500 }
        ];
        
        treePositions.forEach((tree, index) => {
            const screenX = cx + tree.x * 0.5;
            const screenY = cy + tree.z * 0.3;
            const size = 80 - tree.z * 0.1;
            
            if (size > 0) {
                // Tree trunk
                this.ctx.fillStyle = '#1a1a1a';
                this.ctx.fillRect(screenX - size * 0.1, screenY, size * 0.2, size * 0.5);
                
                // Tree foliage (triangle)
                this.ctx.fillStyle = '#0a3a0a';
                this.ctx.beginPath();
                this.ctx.moveTo(screenX - size * 0.3, screenY);
                this.ctx.lineTo(screenX + size * 0.3, screenY);
                this.ctx.lineTo(screenX, screenY - size * 0.6);
                this.ctx.closePath();
                this.ctx.fill();
            }
        });
    }
    
    renderEntities(cx, cy) {
        this.entities.forEach(entity => {
            if (entity.type === 'deer') {
                this.renderDeer(entity, cx, cy);
            } else if (entity.type === 'fox') {
                this.renderFox(entity, cx, cy);
            } else if (entity.type === 'anomaly') {
                if (this.anomalyVisible) {
                    this.renderAnomalyEntity(entity, cx, cy);
                }
            }
        });
    }
    
    renderDeer(entity, cx, cy) {
        const screenX = cx + entity.x * 0.5;
        const screenY = cy + entity.z * 0.3;
        const size = 40;
        
        // Simple deer shape
        this.ctx.fillStyle = '#8b4513';
        this.ctx.fillRect(screenX - size * 0.3, screenY - size * 0.5, size * 0.6, size);
        
        // Head
        this.ctx.fillRect(screenX - size * 0.2, screenY - size * 0.7, size * 0.4, size * 0.3);
        
        // Legs
        this.ctx.fillRect(screenX - size * 0.25, screenY + size * 0.3, size * 0.1, size * 0.3);
        this.ctx.fillRect(screenX + size * 0.15, screenY + size * 0.3, size * 0.1, size * 0.3);
    }
    
    renderFox(entity, cx, cy) {
        const screenX = cx + entity.x * 0.5;
        const screenY = cy + entity.z * 0.3;
        const size = 30;
        
        // Fox shape (orange)
        this.ctx.fillStyle = '#cc5500';
        this.ctx.fillRect(screenX - size * 0.3, screenY - size * 0.4, size * 0.6, size * 0.8);
        
        // Tail
        this.ctx.fillRect(screenX + size * 0.3, screenY - size * 0.2, size * 0.4, size * 0.2);
    }
    
    renderPlayers(cx, cy) {
        Object.values(this.players).forEach(player => {
            if (player.id === this.playerId) return; // Don't render self
            
            const screenX = cx + player.x * 0.5;
            const screenY = cy + player.z * 0.3;
            const size = 50;
            
            // Player body
            this.ctx.fillStyle = player.isHidden ? '#335533' : '#446644';
            this.ctx.fillRect(screenX - size * 0.2, screenY - size * 0.5, size * 0.4, size);
            
            // Player head
            this.ctx.fillStyle = '#ffccaa';
            this.ctx.fillRect(screenX - size * 0.15, screenY - size * 0.7, size * 0.3, size * 0.25);
            
            // Name tag
            this.ctx.fillStyle = '#fff';
            this.ctx.font = '12px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(player.id.substr(0, 4), screenX, screenY - size * 0.8);
        });
    }
    
    renderItems(cx, cy) {
        this.items.forEach(item => {
            const screenX = cx + item.x * 0.5;
            const screenY = cy + item.z * 0.3;
            const size = 20;
            
            // Item glow
            this.ctx.fillStyle = '#ffff00';
            this.ctx.beginPath();
            this.ctx.arc(screenX, screenY, size * 0.5, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
    
    renderAnomaly(cx, cy) {
        // Creepy anomaly effect
        const time = Date.now() * 0.001;
        const radius = 100 + Math.sin(time) * 20;
        
        const gradient = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        gradient.addColorStop(0, 'rgba(255, 0, 0, 0.3)');
        gradient.addColorStop(0.5, 'rgba(100, 0, 0, 0.1)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Static/noise effect
        if (Math.random() < 0.1) {
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            for (let i = 0; i < 100; i++) {
                const x = Math.random() * this.canvas.width;
                const y = Math.random() * this.canvas.height;
                const w = Math.random() * 100;
                const h = 2;
                this.ctx.fillRect(x, y, w, h);
            }
        }
    }
    
    renderAnomalyEntity(entity, cx, cy) {
        const screenX = cx + entity.x * 0.5;
        const screenY = cy + entity.z * 0.3;
        
        // Distorted humanoid shape
        this.ctx.fillStyle = 'rgba(50, 0, 0, 0.8)';
        this.ctx.fillRect(screenX - 30, screenY - 80, 60, 100);
        
        // Glowing eyes
        this.ctx.fillStyle = '#ff0000';
        this.ctx.beginPath();
        this.ctx.arc(screenX - 15, screenY - 60, 5, 0, Math.PI * 2);
        this.ctx.arc(screenX + 15, screenY - 60, 5, 0, Math.PI * 2);
        this.ctx.fill();
    }
    
    renderOverlays() {
        // Vignette effect
        const gradient = this.ctx.createRadialGradient(
            this.canvas.width / 2, this.canvas.height / 2, 0,
            this.canvas.width / 2, this.canvas.height / 2, this.canvas.width * 0.7
        );
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
        
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Scanlines (analog horror effect)
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        for (let y = 0; y < this.canvas.height; y += 4) {
            this.ctx.fillRect(0, y, this.canvas.width, 2);
        }
    }
}

// Initialize game when page loads
let game;
window.addEventListener('load', () => {
    game = new AnalogHorrorGame();
});

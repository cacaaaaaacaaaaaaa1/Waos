const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static(path.join(__dirname, '../client')));
app.use('/js', express.static(path.join(__dirname, '../client/js')));

// Game state
const gameState = {
  players: {},
  entities: [],
  items: [],
  time: 0,
  day: 1,
  phase: 'survival' // survival, finalNight, rescued
};

// Entity types: deer, mutatedBear, fox, anomaly
const entityTypes = {
  deer: { health: 50, speed: 2, drops: ['meat', 'hide'] },
  mutatedBear: { health: 300, speed: 3.5, damage: 50, invisible: true },
  fox: { health: 30, speed: 4, stealsItems: true },
  anomaly: { health: 100, speed: 5, invisible: true, makesSounds: true }
};

// Crafting recipes
const recipes = {
  molotov: { ingredients: { bottle: 1, cloth: 1, alcohol: 1 }, result: 'molotov' },
  bandage: { ingredients: { cloth: 2, alcohol: 1 }, result: 'bandage' },
  rifleAmmo: { ingredients: { scrap: 2, powder: 1 }, result: 'ammo' },
  shelter: { ingredients: { wood: 10, hide: 2 }, result: 'shelter' }
};

// Item types
const itemTypes = [
  'wood', 'meat', 'hide', 'bottle', 'cloth', 'alcohol', 
  'scrap', 'powder', 'gasoline', 'antennaPart', 'rifle', 
  'ammo', 'medkit', 'beer', 'cigarettes', 'molotov', 'bandage'
];

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);
  
  // Initialize player
  gameState.players[socket.id] = {
    id: socket.id,
    x: Math.random() * 1000 - 500,
    z: Math.random() * 1000 - 500,
    y: 0,
    health: 100,
    hunger: 100,
    inventory: {},
    isCrouching: false,
    isHidden: false,
    lastAction: Date.now()
  };
  
  // Send initial game state
  socket.emit('gameInit', {
    playerId: socket.id,
    gameState: getPublicGameState()
  });
  
  // Handle player movement
  socket.on('playerMove', (data) => {
    const player = gameState.players[socket.id];
    if (player) {
      player.x = data.x;
      player.z = data.z;
      player.y = data.y || 0;
      
      io.emit('playerMoved', {
        playerId: socket.id,
        position: { x: player.x, y: player.y, z: player.z }
      });
    }
  });
  
  // Handle player actions
  socket.on('playerAction', (data) => {
    const player = gameState.players[socket.id];
    if (!player) return;
    
    switch (data.action) {
      case 'chopTree':
        addItemToInventory(player, 'wood', Math.floor(Math.random() * 3) + 2);
        socket.emit('actionResult', { action: 'chopTree', items: { wood: 2 } });
        break;
        
      case 'hunt':
        // Check for nearby deer
        const nearbyDeer = gameState.entities.find(e => 
          e.type === 'deer' && 
          Math.sqrt(Math.pow(e.x - player.x, 2) + Math.pow(e.z - player.z, 2)) < 10
        );
        
        if (nearbyDeer) {
          addItemToInventory(player, 'meat', 2);
          addItemToInventory(player, 'hide', 1);
          removeEntity(nearbyDeer.id);
          socket.emit('actionResult', { action: 'hunt', items: { meat: 2, hide: 1 } });
        }
        break;
        
      case 'pickup':
        const nearbyItem = gameState.items.find(i => 
          Math.sqrt(Math.pow(i.x - player.x, 2) + Math.pow(i.z - player.z, 2)) < 5
        );
        
        if (nearbyItem) {
          addItemToInventory(player, nearbyItem.type, nearbyItem.amount);
          removeItem(nearbyItem.id);
          socket.emit('actionResult', { action: 'pickup', item: nearbyItem });
        }
        break;
        
      case 'craft':
        const recipe = recipes[data.recipe];
        if (recipe && canCraft(player, recipe)) {
          consumeIngredients(player, recipe);
          addItemToInventory(player, recipe.result, 1);
          socket.emit('actionResult', { action: 'craft', recipe: data.recipe, result: recipe.result });
        }
        break;
        
      case 'hide':
        player.isHidden = data.hidden;
        io.emit('playerVisibility', { playerId: socket.id, hidden: player.isHidden });
        break;
        
      case 'useItem':
        useItem(player, data.item);
        socket.emit('actionResult', { action: 'useItem', item: data.item });
        break;
    }
    
    socket.emit('inventoryUpdate', { inventory: player.inventory });
  });
  
  // Handle chat
  socket.on('chatMessage', (data) => {
    io.emit('chatMessage', {
      playerId: socket.id,
      message: data.message,
      timestamp: Date.now()
    });
  });
  
  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    delete gameState.players[socket.id];
    io.emit('playerDisconnected', { playerId: socket.id });
  });
});

// Helper functions
function addItemToInventory(player, itemType, amount) {
  if (!player.inventory[itemType]) {
    player.inventory[itemType] = 0;
  }
  player.inventory[itemType] += amount;
}

function canCraft(player, recipe) {
  for (const [ingredient, amount] of Object.entries(recipe.ingredients)) {
    if (!player.inventory[ingredient] || player.inventory[ingredient] < amount) {
      return false;
    }
  }
  return true;
}

function consumeIngredients(player, recipe) {
  for (const [ingredient, amount] of Object.entries(recipe.ingredients)) {
    player.inventory[ingredient] -= amount;
    if (player.inventory[ingredient] <= 0) {
      delete player.inventory[ingredient];
    }
  }
}

function useItem(player, itemName) {
  switch (itemName) {
    case 'medkit':
      player.health = Math.min(100, player.health + 50);
      break;
    case 'bandage':
      player.health = Math.min(100, player.health + 20);
      break;
    case 'meat':
      player.hunger = Math.min(100, player.hunger + 30);
      break;
    case 'beer':
      player.hunger = Math.min(100, player.hunger + 10);
      break;
  }
  
  if (player.inventory[itemName]) {
    player.inventory[itemName]--;
    if (player.inventory[itemName] <= 0) {
      delete player.inventory[itemName];
    }
  }
}

function removeEntity(entityId) {
  gameState.entities = gameState.entities.filter(e => e.id !== entityId);
  io.emit('entityRemoved', { entityId });
}

function removeItem(itemId) {
  gameState.items = gameState.items.filter(i => i.id !== itemId);
  io.emit('itemRemoved', { itemId });
}

function getPublicGameState() {
  return {
    players: Object.values(gameState.players).map(p => ({
      id: p.id,
      x: p.x,
      y: p.y,
      z: p.z,
      isHidden: p.isHidden
    })),
    entities: gameState.entities,
    items: gameState.items,
    time: gameState.time,
    day: gameState.day,
    phase: gameState.phase
  };
}

// Spawn entities periodically
function spawnEntities() {
  // Spawn deer
  if (gameState.entities.filter(e => e.type === 'deer').length < 10) {
    const deer = {
      id: `deer_${Date.now()}_${Math.random()}`,
      type: 'deer',
      x: Math.random() * 1000 - 500,
      z: Math.random() * 1000 - 500,
      y: 0,
      health: entityTypes.deer.health,
      ...entityTypes.deer
    };
    gameState.entities.push(deer);
    io.emit('entitySpawned', { entity: deer });
  }
  
  // Spawn fox occasionally
  if (Math.random() < 0.01 && gameState.entities.filter(e => e.type === 'fox').length < 2) {
    const fox = {
      id: `fox_${Date.now()}_${Math.random()}`,
      type: 'fox',
      x: Math.random() * 1000 - 500,
      z: Math.random() * 1000 - 500,
      y: 0,
      health: entityTypes.fox.health,
      ...entityTypes.fox
    };
    gameState.entities.push(fox);
    io.emit('entitySpawned', { entity: fox });
  }
}

// Anomaly behavior - makes sounds and plays with players
function anomalyBehavior() {
  const anomaly = gameState.entities.find(e => e.type === 'anomaly');
  if (anomaly) {
    // Randomly make sounds behind players
    if (Math.random() < 0.1) {
      const players = Object.values(gameState.players);
      if (players.length > 0) {
        const targetPlayer = players[Math.floor(Math.random() * players.length)];
        io.emit('anomalySound', {
          playerId: targetPlayer.id,
          position: {
            x: targetPlayer.x + (Math.random() - 0.5) * 20,
            z: targetPlayer.z + (Math.random() - 0.5) * 20
          }
        });
      }
    }
    
    // Toggle invisibility
    anomaly.invisible = Math.random() < 0.7;
    io.emit('anomalyVisibility', { visible: !anomaly.invisible });
  }
}

// Game loop
setInterval(() => {
  // Update game time
  gameState.time++;
  if (gameState.time % 1200 === 0) { // Every 1200 ticks = 1 day
    gameState.day++;
    gameState.time = 0;
    
    // Check for final night
    if (gameState.day >= 5 && gameState.phase === 'survival') {
      gameState.phase = 'finalNight';
      io.emit('gamePhaseChange', { phase: 'finalNight' });
      
      // Spawn anomaly for final night
      const anomaly = {
        id: 'anomaly_final',
        type: 'anomaly',
        x: 0,
        z: 0,
        y: 0,
        health: entityTypes.anomaly.health,
        ...entityTypes.anomaly
      };
      gameState.entities.push(anomaly);
      io.emit('entitySpawned', { entity: anomaly });
    }
  }
  
  // Send game state updates
  io.emit('gameStateUpdate', getPublicGameState());
  
}, 100); // 10 ticks per second

// Entity spawning loop
setInterval(spawnEntities, 5000);

// Anomaly behavior loop
setInterval(anomalyBehavior, 2000);

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Visit http://localhost:${PORT} to play`);
});

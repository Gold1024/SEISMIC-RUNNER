const SOUNDS = ['calm_jump.mp3', 'soft_collect.mp3', 'gentle_game_over.mp3'];

class AudioManager {
    constructor() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.buffers = {};
        this.basePath = './';
        this.isLoaded = false;

        // Map existing game sound names to new peaceful assets
        this.alias = {
            jump: 'calm_jump',
            collect_token: 'soft_collect',
            game_over: 'gentle_game_over',
        };
        
        // Keep track of user gestures to allow context to start
        document.addEventListener('pointerdown', this.initContext.bind(this), { once: true });
        document.addEventListener('keydown', this.initContext.bind(this), { once: true });
    }

    async loadSounds() {
        if (this.isLoaded) return;
        
        const loadPromises = SOUNDS.map(async (name) => {
            try {
                const response = await fetch(this.basePath + name);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
                this.buffers[name.replace('.mp3', '')] = audioBuffer;
            } catch (error) {
                console.error(`Error loading ${name}:`, error);
            }
        });

        await Promise.all(loadPromises);
        this.isLoaded = true;
        console.log('Audio loaded.');
    }

    playSound(name, volume = 1, loop = false) {
        // Resolve alias to peaceful asset
        const resolved = this.alias[name] || name;

        if (!this.buffers[resolved]) {
            return;
        }

        // Ensure context is running
        this.initContext();

        const source = this.audioContext.createBufferSource();
        source.buffer = this.buffers[resolved];

        const gainNode = this.audioContext.createGain();
        // Slightly reduce default volume for softer feel
        gainNode.gain.value = Math.max(0, Math.min(1, volume * 0.85));

        source.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        source.loop = loop;
        source.start(0);
        return source; 
    }

    initContext() {
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }
}

export const audioManager = new AudioManager();
audioManager.loadSounds();


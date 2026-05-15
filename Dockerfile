FROM node:20-slim

# Install Python and ffmpeg on top of the Node image
RUN apt-get update && apt-get install -y \
    python3 python3-pip python3-venv ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install bgutil POT provider globally
RUN npm install -g @brainicism/bgutil-ytdlp-pot-provider

# Install Python deps
COPY requirements.txt .
RUN pip3 install --no-cache-dir -r requirements.txt --break-system-packages

COPY . .

EXPOSE 8000

# Start POT server in background then start app
CMD node /usr/local/lib/node_modules/@brainicism/bgutil-ytdlp-pot-provider/server.js & python3 main.py

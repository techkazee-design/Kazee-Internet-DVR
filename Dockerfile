FROM python:3.12-slim

# Install system deps: ffmpeg + Node.js (for yt-dlp EJS solver + POT provider)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    curl \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python deps
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install the bgutil POT provider server (generates PO Tokens for yt-dlp)
RUN npm install -g @brainicism/bgutil-ytdlp-pot-provider

COPY . .

EXPOSE 8000

# Start the POT provider server in background, then start the app
CMD node /usr/local/lib/node_modules/@brainicism/bgutil-ytdlp-pot-provider/server.js & python main.py

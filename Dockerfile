FROM python:3.12-slim

# ffmpeg for media processing, Node.js for yt-dlp EJS solver + POT provider
RUN apt-get update && apt-get install -y \
    ffmpeg curl \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# bgutil POT provider — generates PO Tokens so YouTube doesn't block server IPs
RUN npm install -g @brainicism/bgutil-ytdlp-pot-provider

COPY . .

EXPOSE 8000

# Start POT server on port 4416 (background), then start the app
CMD node $(npm root -g)/@brainicism/bgutil-ytdlp-pot-provider/server.js & python main.py

FROM python:3.12-slim

# Install ffmpeg and Node.js
RUN apt-get update && apt-get install -y \
    ffmpeg curl \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies (includes bgutil-ytdlp-pot-provider)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# Start the bgutil POT server (port 4416) then the app
CMD python -m bgutil_ytdlp_pot_provider.server & python main.py

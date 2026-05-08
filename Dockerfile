FROM python:3.12-slim

# Install ffmpeg
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy all project files
COPY . .

# If cookies.txt exists, it will be copied above and used automatically
# The app reads it from /app/cookies.txt via config.py

# Expose port (Railway sets PORT env var)
EXPOSE 8000

# Start the server
CMD ["python", "main.py"]

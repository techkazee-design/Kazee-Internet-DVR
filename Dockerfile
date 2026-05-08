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

# Fix cookies.txt line endings at build time
# Converts any \r\n or literal \t to proper format
RUN python3 -c "
import os, re
path = '/app/cookies.txt'
if os.path.exists(path):
    with open(path, 'rb') as f:
        data = f.read()
    # Decode
    text = data.decode('utf-8', errors='replace')
    # Fix literal backslash-t to real tab
    text = text.replace('\\\\t', '\t')
    # Fix Windows CRLF to Unix LF
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(text)
    print('cookies.txt fixed')
else:
    print('no cookies.txt found')
"

EXPOSE 8000
CMD ["python", "main.py"]

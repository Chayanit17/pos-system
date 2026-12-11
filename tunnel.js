const { spawn } = require('child_process');
spawn('D:\\Project Structure\\pos-system\\ngrok.exe', ['http', '--url=https://employer-clerk-squishier.ngrok-free.dev', '5000'], { stdio: 'inherit' });

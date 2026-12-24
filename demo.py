"""Local demonstration. No outside access, Telegram or external database."""
import os,runpy,threading,webbrowser
from pathlib import Path
os.chdir(Path(__file__).parent)
os.environ.update(DEMO='1',CLUB_DB='demo.db',HOST='127.0.0.1',PORT='8080',DATABASE_URL='',BOT_TOKEN='',ADMIN_TELEGRAM_ID='',APP_URL='',ICE_SERVERS='[]',BACKUP_DIR='')
print('Local members player1 through player8 and admin. Password for demo only: local-only-demo')
threading.Timer(1.5,webbrowser.open,args=['http://127.0.0.1:8080']).start()
runpy.run_path('server.py',run_name='__main__')

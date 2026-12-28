"""Install a per-user daily macOS job. Uses the current checkout and virtualenv."""
import os, plistlib, shutil, subprocess, sys
from pathlib import Path

here = Path(__file__).resolve().parent
label = 'com.obamaeats.daily'
target = Path.home()/'Library/LaunchAgents'/f'{label}.plist'
target.parent.mkdir(exist_ok=True,parents=True)
log = str(Path.home()/'Library/Logs'/f'{label}.log')
paths = [str(Path(shutil.which(tool)).parent) for tool in ('node','ffmpeg')]
job = dict(Label=label, WorkingDirectory=str(here.parent),
           ProgramArguments=[sys.executable,str(here/'rolling.py')],
           EnvironmentVariables=dict(PATH=':'.join(paths+['/usr/bin','/bin'])),
           StartCalendarInterval=dict(Hour=9, Minute=0), StandardOutPath=log, StandardErrorPath=log)
domain = f'gui/{os.getuid()}'
if target.exists():
    subprocess.run(['launchctl','bootout',domain+'/'+label],check=False)
target.write_bytes(plistlib.dumps(job))
subprocess.run(['launchctl','bootstrap',domain,target],check=True)

import urllib.request
import json

req = urllib.request.Request('http://127.0.0.1:8000/api/users?skip=0&limit=100')
try:
    with urllib.request.urlopen(req) as response:
        html = response.read()
        print(html.decode('utf-8'))
except Exception as e:
    print(e)

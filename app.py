import os
import xml.etree.ElementTree as ET
import requests
from flask import Flask, render_template, jsonify, request
from datetime import datetime

app = Flask(__name__)

# Cache structure to store release notes in memory and avoid hitting Google's feeds too frequently
cache = {
    'data': None,
    'last_fetched': None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    response = requests.get(FEED_URL, headers=headers, timeout=15)
    response.raise_for_status()
    
    # Parse the XML response
    root = ET.fromstring(response.content)
    
    # Atom namespace is typically 'http://www.w3.org/2005/Atom'
    namespaces = {'ns': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    # Check if there are namespaces in the tag or search using local-name fallback if namespace changes
    found_entries = root.findall('.//ns:entry', namespaces)
    if not found_entries:
        found_entries = root.findall('.//entry')
        
    for entry in found_entries:
        title_el = entry.find('ns:title', namespaces)
        if title_el is None:
            title_el = entry.find('title')
            
        updated_el = entry.find('ns:updated', namespaces)
        if updated_el is None:
            updated_el = entry.find('updated')
            
        content_el = entry.find('ns:content', namespaces)
        if content_el is None:
            content_el = entry.find('content')
            
        id_el = entry.find('ns:id', namespaces)
        if id_el is None:
            id_el = entry.find('id')
            
        link_el = entry.find('ns:link', namespaces)
        if link_el is None:
            link_el = entry.find('link')
            
        # Link extraction
        link = ''
        if link_el is not None:
            link = link_el.attrib.get('href', '')
        
        title = title_el.text if title_el is not None else 'No Title'
        updated = updated_el.text if updated_el is not None else ''
        content = content_el.text if content_el is not None else ''
        entry_id = id_el.text if id_el is not None else ''
        
        # Clean title
        if title:
            title = title.strip()
        
        # Try to parse and format the updated timestamp for a nicer frontend representation
        formatted_date = updated
        try:
            # Typical Atom format: '2023-11-20T18:00:00Z' or '2023-11-20T18:00:00-08:00'
            date_str = updated.split('T')[0]
            dt = datetime.strptime(date_str, "%Y-%m-%d")
            formatted_date = dt.strftime("%B %d, %Y")
        except Exception:
            pass

        entries.append({
            'id': entry_id,
            'title': title,
            'updated': updated,
            'formatted_date': formatted_date,
            'content': content,
            'link': link
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    # Check if we have cached data and if it's less than 10 minutes old
    now = datetime.now()
    use_cache = (
        not force_refresh and 
        cache['data'] is not None and 
        cache['last_fetched'] is not None and 
        (now - cache['last_fetched']).seconds < 600
    )
    
    if use_cache:
        return jsonify({
            'success': True,
            'source': 'cache',
            'last_fetched': cache['last_fetched'].isoformat(),
            'releases': cache['data']
        })
        
    try:
        releases = fetch_and_parse_feed()
        cache['data'] = releases
        cache['last_fetched'] = now
        
        return jsonify({
            'success': True,
            'source': 'network',
            'last_fetched': now.isoformat(),
            'releases': releases
        })
    except Exception as e:
        # If network fetch fails, fallback to cache if available
        if cache['data'] is not None:
            return jsonify({
                'success': True,
                'source': 'fallback_cache',
                'last_fetched': cache['last_fetched'].isoformat(),
                'releases': cache['data'],
                'warning': f"Failed to fetch fresh data: {str(e)}. Displaying cached data."
            })
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)

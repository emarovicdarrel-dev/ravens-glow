"""Adds a release signing configuration to the generated Android project."""
import pathlib
import re
import sys

path = pathlib.Path('android/app/build.gradle')
text = path.read_text()

if 'signingConfigs' in text:
    print('Signing already configured')
    sys.exit(0)

signing = '''signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_PATH"))
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEYSTORE_PASSWORD")
            storeType "pkcs12"
        }
    }
    '''

idx = text.find('buildTypes')
if idx == -1:
    sys.exit('Could not find the buildTypes block in build.gradle')
text = text[:idx] + signing + text[idx:]

idx = text.index('buildTypes')
release = re.search(r'release\s*\{', text[idx:])
if not release:
    sys.exit('Could not find the release block in build.gradle')
pos = idx + release.end()
text = text[:pos] + '\n            signingConfig signingConfigs.release' + text[pos:]

path.write_text(text)
print('Release signing added')

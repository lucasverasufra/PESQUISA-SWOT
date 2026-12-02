#!/usr/bin/env python3
"""Gera adm-dados.js: os resultados das entrevistas, criptografados com a senha da área ADM.

Uso (na pasta do projeto):
    python3 ferramentas/gerar_adm.py

Lê todos os CSVs exportados pelos formulários que estiverem em dados/ e nas
subpastas (dados/coex/, dados/cooperativas/). SWOT da COEX, Venn da COEX e Venn
das cooperativas são reconhecidos pelo cabeçalho; linhas repetidas são ignoradas.
Depois pede a senha e grava adm-dados.js. A senha não fica salva em lugar nenhum.
Precisa do pacote "cryptography" (pip install cryptography).
"""
import csv, getpass, glob, io, json, os, sys, base64, datetime
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ITER = 600_000
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Q = {'Força': 'F', 'Fraqueza': 'W', 'Oportunidade': 'O', 'Ameaça': 'T'}
REL = {'Ajuda': 'a', 'Neutra': 'n', 'Atrapalha': 'r'}


def ler(caminho):
    with io.open(caminho, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f, delimiter=';'))


def main():
    swot, venn, coop, vistos = [], [], [], set()
    arquivos = sorted(glob.glob(os.path.join(RAIZ, 'dados', '**', '*.csv'), recursive=True))
    for arq in arquivos:
        for r in ler(arq):
            r = {k.strip(): (v or '').strip() for k, v in r.items() if k}
            chave = json.dumps(r, sort_keys=True, ensure_ascii=False)
            if chave in vistos:
                continue
            vistos.add(chave)
            base = {'nome': r.get('Entrevistado', ''), 'funcao': r.get('Função', ''), 'data': r.get('Data', '')}
            if 'Quadrante' in r:
                swot.append({**base, 'tema': r['Tema'], 'q': Q.get(r['Quadrante'], ''), 'texto': r['Resposta'],
                             'dec': r.get('Decisivo', '').lower() == 'sim'})
            elif 'Ator' in r:
                linha = {**base, 'ator': r['Ator'], 'imp': int(r['Importância']), 'prox': int(r['Proximidade']),
                         'rel': REL.get(r['Relação'], 'n'), 'obs': r.get('Observação', '')}
                if 'Cooperativa' in r:
                    coop.append({'coop': r['Cooperativa'], **linha})
                else:
                    venn.append(linha)
    if not swot and not venn and not coop:
        sys.exit('Nenhum CSV de SWOT ou Venn encontrado em dados/.')

    senha = os.environ.get('ADM_SENHA') or getpass.getpass('Senha da área ADM: ')
    dados = {'gerado': datetime.date.today().isoformat(), 'swot': swot, 'venn': venn, 'coop': coop}
    salt, iv = os.urandom(16), os.urandom(12)
    chave = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(senha.encode())
    ct = AESGCM(chave).encrypt(iv, json.dumps(dados, ensure_ascii=False).encode(), None)
    b64 = lambda b: base64.b64encode(b).decode()
    saida = os.path.join(RAIZ, 'adm-dados.js')
    with open(saida, 'w', encoding='utf-8') as f:
        f.write('// Gerado por ferramentas/gerar_adm.py. Conteúdo criptografado (AES-GCM, chave PBKDF2-SHA256).\n')
        f.write('window.ADM_DADOS=' + json.dumps({'iter': ITER, 'salt': b64(salt), 'iv': b64(iv), 'ct': b64(ct)}) + ';\n')
    print(f'{len(arquivos)} CSV(s) lidos: {len(swot)} respostas SWOT, {len(venn)} notas Venn COEX, '
          f'{len(coop)} notas Venn cooperativas → {saida}')


if __name__ == '__main__':
    main()

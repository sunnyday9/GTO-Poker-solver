"""Original adapter for authored portable finite games; OpenSpiel owns BR evaluation."""
import json
import numpy as np
import pyspiel
from open_spiel.python import policy as policy_api

class PortableGame(pyspiel.Game):
 def __init__(self,data):
  self.data=data
  kind=pyspiel.GameType(short_name='riverlab_portable',long_name='Authored finite public-range poker control',dynamics=pyspiel.GameType.Dynamics.SEQUENTIAL,chance_mode=pyspiel.GameType.ChanceMode.EXPLICIT_STOCHASTIC,information=pyspiel.GameType.Information.IMPERFECT_INFORMATION,utility=pyspiel.GameType.Utility.GENERAL_SUM,reward_model=pyspiel.GameType.RewardModel.TERMINAL,max_num_players=data['players'],min_num_players=data['players'],provides_information_state_string=True,provides_information_state_tensor=False,provides_observation_string=True,provides_observation_tensor=False,parameter_specification={})
  info=pyspiel.GameInfo(num_distinct_actions=data['maxActions'],max_chance_outcomes=len(data['worlds']),num_players=data['players'],min_utility=data['minUtility']-1e-9,max_utility=data['maxUtility']+1e-9,utility_sum=None,max_game_length=data['maxDepth'])
  super().__init__(kind,info,{})
 def new_initial_state(self):return PortableState(self)
 def make_py_observer(self,iig_obs_type=None,params=None):return OwnPublicObserver()

class PortableState(pyspiel.State):
 def __init__(self,game):super().__init__(game);self.world=None;self.node=None
 def current_player(self):
  if self.world is None:return pyspiel.PlayerId.CHANCE
  actor=self.get_game().data['nodes'][self.node]['actor']
  return pyspiel.PlayerId.TERMINAL if actor<0 else actor
 def _legal_actions(self,player):return list(range(len(self.get_game().data['nodes'][self.node]['children'])))
 def chance_outcomes(self):return [(i,w['probability']) for i,w in enumerate(self.get_game().data['worlds'])]
 def _apply_action(self,action):
  data=self.get_game().data
  if self.world is None:self.world=action;self.node=data['worlds'][action]['root']
  else:self.node=data['nodes'][self.node]['children'][action]
 def is_terminal(self):return self.world is not None and self.get_game().data['nodes'][self.node]['actor']<0
 def returns(self):return self.get_game().data['nodes'][self.node]['returns'] if self.is_terminal() else [0.0]*self.get_game().data['players']
 def _action_to_string(self,player,action):return 'private-world' if player==pyspiel.PlayerId.CHANCE else self.get_game().data['nodes'][self.node]['labels'][action]
 def __str__(self):return 'root-chance' if self.world is None else f'w{self.world}/n{self.node}'

class OwnPublicObserver:
 def __init__(self):self.tensor=np.zeros(0,dtype=np.float32);self.dict={}
 def set_from(self,state,player):pass
 def string_from(self,state,player):
  if state.world is None:return 'undealt'
  data=state.get_game().data;node=data['nodes'][state.node]
  return json.dumps([player,sorted(data['worlds'][state.world]['holes'][player]),data['board'],node['history']],separators=(',',':'))

class FrozenPolicy(policy_api.Policy):
 def __init__(self,game):super().__init__(game,list(range(game.num_players())))
 def action_probabilities(self,state,player_id=None):
  key=state.information_state_string(state.current_player() if player_id is None else player_id);row=state.get_game().data['policy'][key]
  actions=state.legal_actions();assert len(row)==len(actions)
  return dict(zip(actions,row))
